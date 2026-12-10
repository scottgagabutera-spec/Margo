import { NextResponse } from 'next/server'
import { assertAdmin } from '@/lib/admin-auth'
import {
  fetchSignupsByDayForOverview,
  GROWTH_SIGNUP_WINDOW_DAYS,
  GROWTH_TIMEZONE,
} from '@/lib/admin-overview-kpis'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

/** Signups-by-day sparkline data only (bounded profile scan). */
export async function GET() {
  const gate = await assertAdmin()
  if (!gate.ok) return gate.res

  const admin = getSupabaseAdmin()
  const result = await fetchSignupsByDayForOverview(admin, GROWTH_SIGNUP_WINDOW_DAYS)
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 500 })
  }

  return NextResponse.json({
    signupsByDay: result.days,
    windowDays: GROWTH_SIGNUP_WINDOW_DAYS,
    timezone: GROWTH_TIMEZONE,
  })
}