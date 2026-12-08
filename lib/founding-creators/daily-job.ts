import type { SupabaseClient } from '@supabase/supabase-js'
import { FOUNDING_CREATOR_MESSAGES } from '@/lib/founding-creators/messages'

export type FoundingCreatorProgress = {
  weeks_completed: number
  required_weeks: number
  percent: number
  program_week: number
  term_weeks: number
  posted_this_week: boolean
  last_post_at: string | null
  weeks_missed_in_a_row: number
  term_ended: boolean
}

type ProgramRow = {
  profile_id: string
  status: string
  joined_at: string
}

function isoMonthKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function isoWeekKey(d: Date): string {
  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const day = tmp.getUTCDay() || 7
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1))
  const week = Math.ceil((((tmp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7)
  return `${tmp.getUTCFullYear()}-${String(week).padStart(2, '0')}`
}

function milestoneKey(percent: number): string | null {
  if (percent >= 75) return 'milestone_75'
  if (percent >= 50) return 'milestone_50'
  if (percent >= 25) return 'milestone_25'
  return null
}

/** Insert event row first (unique profile_id + event_key); notify only if insert wins. */
async function recordEventAndNotify(
  admin: SupabaseClient,
  profileId: string,
  eventKey: string,
  body: string,
): Promise<'sent' | 'skipped' | 'failed'> {
  const { error: insErr } = await admin.from('founding_creator_events').insert({
    profile_id: profileId,
    event_key: eventKey,
  })
  if (insErr) {
    if (insErr.code === '23505') return 'skipped'
    console.error('[founding-creators/cron] event insert', eventKey, insErr.message)
    return 'failed'
  }

  const { error: nErr } = await admin.from('notifications').insert({
    recipient_id: profileId,
    type: 'founding_creator',
    actor_id: null,
    data: { kind: eventKey, body },
  })
  if (nErr) {
    console.error('[founding-creators/cron] notification', eventKey, nErr.message)
    return 'failed'
  }
  return 'sent'
}

export async function runFoundingCreatorsDailyJob(admin: SupabaseClient) {
  const { data: rows, error } = await admin
    .from('founding_creators')
    .select('profile_id, status, joined_at')
    .order('joined_at', { ascending: true })
    .limit(50)

  if (error) {
    throw new Error(error.message)
  }

  const programRows = (rows as ProgramRow[]) || []
  const now = new Date()
  let statusUpdates = 0
  let notificationsSent = 0

  for (const row of programRows) {
    const { data: progRaw, error: progErr } = await admin.rpc('founding_creator_progress', {
      p_profile_id: row.profile_id,
    })
    if (progErr || !progRaw) continue
    const prog = progRaw as FoundingCreatorProgress

    let nextStatus = row.status
    if (row.status === 'active') {
      if (prog.weeks_completed >= prog.required_weeks) {
        nextStatus = 'sealed'
      } else if (prog.term_ended && prog.weeks_completed < prog.required_weeks) {
        nextStatus = 'lapsed'
      }
    }

    if (nextStatus !== row.status && row.status !== 'ended') {
      const { error: upErr } = await admin
        .from('founding_creators')
        .update({ status: nextStatus })
        .eq('profile_id', row.profile_id)
      if (!upErr) statusUpdates += 1
    }

    if (row.status === 'ended') {
      continue
    }

    const effectiveStatus = nextStatus
    if (effectiveStatus === 'lapsed' || effectiveStatus === 'ended') {
      continue
    }

    const events: Array<{ key: string; body: string }> = []

    // One-time keys: welcome, milestone_*, sealed. Per-month: monthly_YYYY-MM (not a repeat welcome).
    events.push({
      key: 'welcome',
      body: FOUNDING_CREATOR_MESSAGES.welcome,
    })

    const mk = milestoneKey(prog.percent)
    if (mk) {
      events.push({ key: mk, body: FOUNDING_CREATOR_MESSAGES[mk] })
    }

    if (effectiveStatus === 'sealed' && row.status !== 'sealed') {
      events.push({ key: 'sealed', body: FOUNDING_CREATOR_MESSAGES.sealed })
    }

    events.push({
      key: `monthly_${isoMonthKey(now)}`,
      body: FOUNDING_CREATOR_MESSAGES.monthly,
    })

    if (prog.weeks_missed_in_a_row >= 4 && !prog.posted_this_week) {
      const { data: recentNudge } = await admin
        .from('founding_creator_events')
        .select('created_at')
        .eq('profile_id', row.profile_id)
        .like('event_key', 'nudge_%')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      const lastNudgeAt = recentNudge?.created_at ? new Date(recentNudge.created_at).getTime() : 0
      const fourteenDays = 14 * 24 * 60 * 60 * 1000
      if (Date.now() - lastNudgeAt >= fourteenDays) {
        events.push({
          key: `nudge_${isoWeekKey(now)}`,
          body: FOUNDING_CREATOR_MESSAGES.nudge,
        })
      }
    }

    for (const ev of events) {
      const result = await recordEventAndNotify(admin, row.profile_id, ev.key, ev.body)
      if (result === 'sent') notificationsSent += 1
    }
  }

  return { processed: programRows.length, statusUpdates, notificationsSent }
}