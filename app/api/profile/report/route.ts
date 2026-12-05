import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { consumeHourlyApiRateLimit } from '@/lib/api-rate-limit'
import { POST_REPORT_REASONS, postReportSubmitEnabled, type PostReportReason } from '@/lib/post-report'
import { isProfileReportSchemaError } from '@/lib/profile-report-schema'
import { runProfileReportEmailAfterInsert, runProfileReportEmailJob } from '@/lib/report-email-notify'
import { reportMessage } from '@/lib/observability/report-error'
import { createClient as createServerSupabase } from '@/lib/supabase/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

const REPORTS_PER_HOUR = 40
const REPEAT_WINDOW_MS = 24 * 60 * 60 * 1000

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase.auth.getUser()
  const userId = !error && data?.user?.id ? data.user.id : null
  if (!userId) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
  }

  const limited = await consumeHourlyApiRateLimit({
    route: 'profile/report',
    bucket: userId,
    limit: REPORTS_PER_HOUR,
    failOpenOnDbError: true,
  })
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many reports. Try again later.' }, { status: 429 })
  }

  let json: unknown
  try {
    json = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const body = json as { profileId?: string; reason?: string; note?: string }
  const profileId = typeof body.profileId === 'string' ? body.profileId.trim() : ''
  const reason = body.reason as PostReportReason | undefined
  const note = typeof body.note === 'string' ? body.note.slice(0, 500) : null
  if (!profileId || !reason || !POST_REPORT_REASONS.includes(reason) || !postReportSubmitEnabled(reason)) {
    return NextResponse.json({ error: 'Invalid report' }, { status: 400 })
  }
  if (profileId === userId) {
    return NextResponse.json({ error: 'You cannot report yourself' }, { status: 403 })
  }

  const admin = getSupabaseAdmin()
  if (!admin) {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  const since = new Date(Date.now() - REPEAT_WINDOW_MS).toISOString()
  const { count: recentCount, error: recentErr } = await admin
    .from('profile_reports')
    .select('id', { count: 'exact', head: true })
    .eq('reporter_id', userId)
    .eq('target_user_id', profileId)
    .gte('created_at', since)

  if (!recentErr && (recentCount ?? 0) > 0) {
    return NextResponse.json({ error: 'already_reported', code: 'already_reported' }, { status: 409 })
  }

  const reportedAtIso = new Date().toISOString()
  const { data: inserted, error: insertErr } = await admin
    .from('profile_reports')
    .insert({
      reporter_id: userId,
      target_user_id: profileId,
      reason,
      note,
    })
    .select('id')
    .maybeSingle()

  if (!insertErr && inserted?.id) {
    await runProfileReportEmailAfterInsert({
      reportId: inserted.id,
      targetUserId: profileId,
      reason,
      note,
      reporterId: userId,
      reportedAtIso,
    })
    return NextResponse.json({ ok: true })
  }

  if (insertErr && !isProfileReportSchemaError(insertErr.message, insertErr.code)) {
    if (insertErr.code === '23514') {
      return NextResponse.json({ error: 'You cannot report yourself' }, { status: 403 })
    }
    return NextResponse.json({ error: 'Could not send report' }, { status: 500 })
  }

  const fallbackReportId = randomUUID()
  reportMessage('profile_report_db_insert_failed_email_fallback', 'warning', {
    code: insertErr?.code,
    message: insertErr?.message,
  })
  const emailOutcome = await runProfileReportEmailJob({
    reportId: fallbackReportId,
    targetUserId: profileId,
    reason,
    note,
    reporterId: userId,
    reportedAtIso,
  })
  if (emailOutcome.status === 'failed') {
    return NextResponse.json({ error: 'Could not send report' }, { status: 500 })
  }
  return NextResponse.json({ ok: true, persisted: false })
}