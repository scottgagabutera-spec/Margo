import { NextResponse } from 'next/server'
import { assertAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

/** Service-role snapshot of founding_creators_overview for /admin. */
export async function GET() {
  const gate = await assertAdmin()
  if (!gate.ok) return gate.res

  try {
    const admin = getSupabaseAdmin()
    const { data, error } = await admin
      .from('founding_creators_overview')
      .select(
        'username, status, weeks_completed, last_post_at, benefits_active',
      )
      .order('username', { ascending: true })
      .limit(100)

    if (error) {
      console.error('[admin/founding-creators]', error.message)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ rows: data ?? [] })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Failed to load founders'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}