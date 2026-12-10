import { NextResponse } from 'next/server'
import { assertAdmin } from '@/lib/admin-auth'
import { fetchAdminOperatorCounts } from '@/lib/admin-operator-counts'

const CACHE_MAX_AGE_SEC = 30

/** Bounded operator count snapshot for admin tiles and badges. */
export async function GET() {
  const gate = await assertAdmin()
  if (!gate.ok) return gate.res

  try {
    const result = await fetchAdminOperatorCounts()
    if (!result.ok) {
      console.error('[admin/counts] fetch failed', result.error)
      return NextResponse.json({ error: result.error }, { status: 500 })
    }

    return NextResponse.json(result.data, {
      headers: {
        'Cache-Control': `private, max-age=${CACHE_MAX_AGE_SEC}`,
      },
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Failed to load operator counts'
    console.error('[admin/counts] unhandled', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}