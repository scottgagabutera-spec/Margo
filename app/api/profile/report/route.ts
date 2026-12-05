import { NextRequest, NextResponse } from 'next/server'
import { consumeHourlyApiRateLimit } from '@/lib/api-rate-limit'
import { POST_REPORT_REASONS, postReportSubmitEnabled, type PostReportReason } from '@/lib/post-report'
import { createClient as createServerSupabase } from '@/lib/supabase/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

const REPORTS_PER_HOUR = 40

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

  const { error: insertErr } = await admin.from('profile_reports').insert({
    profile_id: profileId,
    reporter_id: userId,
    reason,
    reason_note: typeof body.note === 'string' ? body.note.slice(0, 500) : null,
  })

  if (insertErr) {
    if (insertErr.code === '23505') {
      return NextResponse.json({ error: 'already_reported', code: 'already_reported' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Could not send report' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}