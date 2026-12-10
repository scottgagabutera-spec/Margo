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
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import type { SupabaseClient } from '@supabase/supabase-js'

type FoundingOverviewRow = {
  username: string
  status: string
  weeks_completed: number | null
  last_post_at: string | null
  benefits_active: boolean | null
}

async function loadFoundingOverviewRows(
  admin: SupabaseClient,
): Promise<{ rows: FoundingOverviewRow[]; error: string | null }> {
  const { data, error } = await admin
    .from('founding_creators_overview')
    .select('username, status, weeks_completed, last_post_at, benefits_active')
    .order('username', { ascending: true })
    .limit(100)

  if (!error && data && data.length > 0) {
    return { rows: data as FoundingOverviewRow[], error: null }
  }

  const { count, error: countErr } = await admin
    .from('founding_creators')
    .select('*', { count: 'exact', head: true })

  if (countErr) {
    return { rows: [], error: countErr.message }
  }

  const enrolledCount = count ?? 0
  if (enrolledCount === 0 && !error) {
    return { rows: (data ?? []) as FoundingOverviewRow[], error: null }
  }

  if (!error && data && data.length > 0) {
    return { rows: data as FoundingOverviewRow[], error: null }
  }

  if (error) {
    console.error('[admin/founding-creators] overview view', error.message)
  } else if (enrolledCount > 0) {
    console.warn(
      '[admin/founding-creators] overview empty but founding_creators has rows — using fallback',
    )
  }

  const { data: fallback, error: fbErr } = await admin
    .from('founding_creators')
    .select('status, profiles!inner(username)')
    .limit(100)

  if (fbErr) {
    return { rows: [], error: fbErr.message }
  }

  const rows: FoundingOverviewRow[] = []
  for (const row of fallback ?? []) {
    const profile = row.profiles as { username?: string } | { username?: string }[] | null
    const username = Array.isArray(profile)
      ? profile[0]?.username
      : profile?.username
    if (!username) continue
    const status = typeof row.status === 'string' ? row.status : 'active'
    rows.push({
      username,
      status,
      weeks_completed: null,
      last_post_at: null,
      benefits_active: status === 'active' || status === 'sealed',
    })
  }
  rows.sort((a, b) => a.username.localeCompare(b.username))

  return { rows, error: null }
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

    const { rows, error } = await loadFoundingOverviewRows(admin)
    if (error) {
      return NextResponse.json({ error }, { status: 500 })
    }

    return NextResponse.json({ rows })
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