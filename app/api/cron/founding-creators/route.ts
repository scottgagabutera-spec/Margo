import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { runFoundingCreatorsDailyJob } from '@/lib/founding-creators/daily-job'

export const runtime = 'nodejs'
export const maxDuration = 60

function authorizeCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) return false
  const auth = request.headers.get('authorization')
  return auth === `Bearer ${secret}`
}

/** Vercel Cron — founder program status + idempotent nudges (max 50 rows). */
export async function GET(request: Request) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const admin = getSupabaseAdmin()
    const result = await runFoundingCreatorsDailyJob(admin)
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Founding creators job failed'
    console.error('[founding-creators/cron] error', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}