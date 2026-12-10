import { NextRequest, NextResponse } from 'next/server'
import { assertAdmin } from '@/lib/admin-auth'
import { formatFoundingAdminDeliveryMessage } from '@/lib/founding-creators/admin-delivery-response'
import {
  deliverFoundingFirstActivation,
  deliverFoundingProgramEnded,
  deliverFoundingReactivation,
  deliverActiveCycleRedelivery,
  isFoundingDeliveryOk,
  isFoundingDeliveryAlreadyDelivered,
} from '@/lib/founding-creators/lifecycle-delivery'
import {
  foundingRowMatchesStatusFilter,
  parseFoundingRosterStatusFilter,
  type FoundingRosterStatusFilter,
} from '@/lib/admin/founding-roster-filter'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import type { SupabaseClient } from '@supabase/supabase-js'

type FoundingOverviewRow = {
  username: string
  status: string
  joined_at?: string | null
  weeks_completed: number | null
  last_post_at: string | null
  benefits_active: boolean | null
}

const OVERVIEW_SELECT =
  'username, status, joined_at, weeks_completed, last_post_at, benefits_active'

function applyFoundingStatusFilter<
  Q extends {
    in(column: string, values: string[]): Q
    eq(column: string, value: string): Q
  },
>(query: Q, statusFilter: FoundingRosterStatusFilter): Q {
  if (statusFilter === 'active') {
    return query.in('status', ['active', 'sealed'])
  }
  if (statusFilter === 'ended') {
    return query.eq('status', 'ended')
  }
  return query
}

async function loadFoundingOverviewRows(
  admin: SupabaseClient,
  offset: number,
  limit: number,
  statusFilter: FoundingRosterStatusFilter,
): Promise<{ rows: FoundingOverviewRow[]; total: number; error: string | null }> {
  const safeOffset = Math.max(0, offset)
  const safeLimit = Math.min(100, Math.max(1, limit))

  let countQuery = admin.from('founding_creators').select('profile_id', { count: 'exact', head: true })
  countQuery = applyFoundingStatusFilter(countQuery, statusFilter)
  const { count: totalCount, error: countErr } = await countQuery

  if (countErr) {
    return { rows: [], total: 0, error: countErr.message }
  }

  const total = totalCount ?? 0
  if (total === 0) {
    return { rows: [], total: 0, error: null }
  }

  let listQuery = admin
    .from('founding_creators_overview')
    .select(OVERVIEW_SELECT)
    .order('username', { ascending: true })
  listQuery = applyFoundingStatusFilter(listQuery, statusFilter)
  const { data, error } = await listQuery.range(safeOffset, safeOffset + safeLimit - 1)

  if (!error && data && data.length > 0) {
    return { rows: data as FoundingOverviewRow[], total, error: null }
  }

  if (error) {
    console.error('[admin/founding-creators] overview view', error.message)
    console.warn(
      '[admin/founding-creators] overview unavailable with rows enrolled — using fallback',
    )
  }

  const { data: fallbackRaw, error: fbErr } = await admin
    .from('founding_creators')
    .select('status, joined_at, profiles!inner(username)')

  if (fbErr) {
    return { rows: [], total, error: fbErr.message }
  }

  const fallbackSorted = [...(fallbackRaw ?? [])]
    .map((row) => {
      const profile = row.profiles as { username?: string } | { username?: string }[] | null
      const username = Array.isArray(profile) ? profile[0]?.username : profile?.username
      const status = typeof row.status === 'string' ? row.status : 'active'
      return { row, username: username ?? '', status }
    })
    .filter((entry) => entry.username && foundingRowMatchesStatusFilter(entry.status, statusFilter))
    .sort((a, b) => a.username.localeCompare(b.username))

  const filteredTotal = fallbackSorted.length
  const fallback = fallbackSorted.slice(safeOffset, safeOffset + safeLimit)

  const rows: FoundingOverviewRow[] = []
  for (const entry of fallback) {
    const row = entry.row
    const status = entry.status
    rows.push({
      username: entry.username,
      status,
      joined_at: (row as { joined_at?: string }).joined_at ?? null,
      weeks_completed: null,
      last_post_at: null,
      benefits_active: status === 'active' || status === 'sealed',
    })
  }

  return { rows, total: filteredTotal, error: null }
}

function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim().replace(/^@/, '')
  return trimmed.length > 0 ? trimmed : null
}

function deliveryPayload(delivery: Awaited<ReturnType<typeof deliverFoundingFirstActivation>>) {
  return {
    notification: delivery.notification,
    message: delivery.message,
    messageId: delivery.messageId,
    eventKey: delivery.eventKey,
  }
}

/** Service-role snapshot of founding_creators_overview for /admin. */
export async function GET(request: NextRequest) {
  const gate = await assertAdmin()
  if (!gate.ok) return gate.res

  try {
    const admin = getSupabaseAdmin()
    const username = normalizeUsername(
      request.nextUrl.searchParams.get('username'),
    )

    if (username) {
      const { data: profile, error: profileErr } = await admin
        .from('profiles')
        .select('id, username, display_name')
        .eq('username', username)
        .maybeSingle()

      if (profileErr) {
        console.error('[admin/founding-creators] search', profileErr.message)
        return NextResponse.json({ error: profileErr.message }, { status: 500 })
      }

      if (!profile) {
        return NextResponse.json({ found: false })
      }

      const { data: enrollment, error: enrollErr } = await admin
        .from('founding_creators')
        .select('status, joined_at, source, notes, free_paid_services')
        .eq('profile_id', profile.id)
        .maybeSingle()

      if (enrollErr) {
        console.error('[admin/founding-creators] enrollment', enrollErr.message)
        return NextResponse.json({ error: enrollErr.message }, { status: 500 })
      }

      return NextResponse.json({
        found: true,
        profile,
        enrollment: enrollment ?? null,
      })
    }

    const offsetRaw = request.nextUrl.searchParams.get('offset')
    const limitRaw = request.nextUrl.searchParams.get('limit')
    const offset = offsetRaw != null ? Math.max(0, parseInt(offsetRaw, 10) || 0) : 0
    const limit = limitRaw != null ? parseInt(limitRaw, 10) || 25 : 25
    const statusFilter = parseFoundingRosterStatusFilter(request.nextUrl.searchParams.get('status'))

    const { rows, total, error } = await loadFoundingOverviewRows(admin, offset, limit, statusFilter)
    if (error) {
      return NextResponse.json({ error }, { status: 500 })
    }

    return NextResponse.json({ rows, total })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Failed to load founders'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

/**
 * POST — enroll a profile in Founding Creators.
 * Body: { username, source?: string, notes?: string }
 */
export async function POST(request: NextRequest) {
  const gate = await assertAdmin()
  if (!gate.ok) return gate.res

  const body = await request.json().catch(() => null)
  const username = normalizeUsername(body?.username)
  if (!username) {
    return NextResponse.json({ error: 'username required' }, { status: 400 })
  }

  const source =
    body?.source === undefined || body?.source === null
      ? null
      : typeof body.source === 'string'
        ? body.source.trim() || null
        : null
  const notes =
    body?.notes === undefined || body?.notes === null
      ? null
      : typeof body.notes === 'string'
        ? body.notes.trim() || null
        : null

  const admin = getSupabaseAdmin()

  const { data: profile, error: profileErr } = await admin
    .from('profiles')
    .select('id, username')
    .eq('username', username)
    .maybeSingle()

  if (profileErr) {
    console.error('[admin/founding-creators] POST profile', profileErr.message)
    return NextResponse.json({ error: profileErr.message }, { status: 500 })
  }
  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  const { data: existing, error: existingErr } = await admin
    .from('founding_creators')
    .select('status, joined_at')
    .eq('profile_id', profile.id)
    .maybeSingle()

  if (existingErr) {
    console.error('[admin/founding-creators] POST existing', existingErr.message)
    return NextResponse.json({ error: existingErr.message }, { status: 500 })
  }

  let lifecycle: 'first_activation' | 'reactivation' = 'first_activation'
  let delivery: Awaited<ReturnType<typeof deliverFoundingFirstActivation>>

  if (!existing) {
    const joinedAt = new Date().toISOString()
    const { error } = await admin.from('founding_creators').insert({
      profile_id: profile.id,
      status: 'active',
      source,
      notes,
      joined_at: joinedAt,
    })
    if (error) {
      console.error('[admin/founding-creators] POST enroll', error.message)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    delivery = await deliverFoundingFirstActivation(admin, profile.id, joinedAt)
  } else if (existing.status === 'ended') {
    lifecycle = 'reactivation'
    const joinedAt = new Date().toISOString()
    const { error } = await admin
      .from('founding_creators')
      .update({
        status: 'active',
        source,
        notes,
        joined_at: joinedAt,
      })
      .eq('profile_id', profile.id)
    if (error) {
      console.error('[admin/founding-creators] POST reactivate', error.message)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    delivery = await deliverFoundingReactivation(admin, profile.id, joinedAt)
  } else {
    const joinedAt = existing.joined_at as string
    const redeliver = await deliverActiveCycleRedelivery(admin, profile.id, joinedAt)
    lifecycle = redeliver.lifecycle
    delivery = redeliver.result
  }

  const formatted = formatFoundingAdminDeliveryMessage(lifecycle, delivery)
  if (!isFoundingDeliveryOk(delivery)) {
    return NextResponse.json(
      {
        error: formatted.message,
        lifecycle,
        delivery: deliveryPayload(delivery),
        complete: false,
      },
      { status: 500 },
    )
  }

  return NextResponse.json({
    ok: true,
    complete: true,
    alreadyDelivered: isFoundingDeliveryAlreadyDelivered(delivery),
    message: formatted.message,
    username: profile.username,
    lifecycle,
    delivery: deliveryPayload(delivery),
  })
}

/**
 * PATCH — end founding enrollment (status ended; row is never deleted).
 * Body: { username }
 */
export async function PATCH(request: NextRequest) {
  const gate = await assertAdmin()
  if (!gate.ok) return gate.res

  const body = await request.json().catch(() => null)
  const username = normalizeUsername(body?.username)
  if (!username) {
    return NextResponse.json({ error: 'username required' }, { status: 400 })
  }

  const admin = getSupabaseAdmin()

  const { data: profile, error: profileErr } = await admin
    .from('profiles')
    .select('id, username')
    .eq('username', username)
    .maybeSingle()

  if (profileErr) {
    console.error('[admin/founding-creators] PATCH profile', profileErr.message)
    return NextResponse.json({ error: profileErr.message }, { status: 500 })
  }
  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  const { data: enrollment, error: enrollErr } = await admin
    .from('founding_creators')
    .select('status, joined_at')
    .eq('profile_id', profile.id)
    .maybeSingle()

  if (enrollErr) {
    console.error('[admin/founding-creators] PATCH enrollment', enrollErr.message)
    return NextResponse.json({ error: enrollErr.message }, { status: 500 })
  }
  if (!enrollment) {
    return NextResponse.json({ error: 'No founding enrollment for this profile' }, { status: 404 })
  }

  const cycleJoinedAt = enrollment.joined_at as string

  if (enrollment.status !== 'ended') {
    const { error } = await admin
      .from('founding_creators')
      .update({ status: 'ended' })
      .eq('profile_id', profile.id)
    if (error) {
      console.error('[admin/founding-creators] PATCH', error.message)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
  }

  const delivery = await deliverFoundingProgramEnded(admin, profile.id, cycleJoinedAt)
  const formatted = formatFoundingAdminDeliveryMessage('ended', delivery)

  if (!isFoundingDeliveryOk(delivery)) {
    return NextResponse.json(
      {
        error: formatted.message,
        lifecycle: 'ended',
        delivery: deliveryPayload(delivery),
        complete: false,
      },
      { status: 500 },
    )
  }

  return NextResponse.json({
    ok: true,
    complete: true,
    alreadyDelivered: isFoundingDeliveryAlreadyDelivered(delivery),
    message: formatted.message,
    username: profile.username,
    status: 'ended',
    lifecycle: 'ended',
    delivery: deliveryPayload(delivery),
  })
}