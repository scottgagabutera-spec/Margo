import { NextRequest, NextResponse } from 'next/server'
import { assertAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import {
  deliverFoundingFirstActivation,
  deliverFoundingProgramEnded,
  deliverFoundingReactivation,
  isFoundingDeliveryOk,
} from '@/lib/founding-creators/lifecycle-delivery'

function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim().replace(/^@/, '')
  return trimmed.length > 0 ? trimmed : null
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
    .select('status')
    .eq('profile_id', profile.id)
    .maybeSingle()

  if (existingErr) {
    console.error('[admin/founding-creators] POST existing', existingErr.message)
    return NextResponse.json({ error: existingErr.message }, { status: 500 })
  }

  if (existing && existing.status !== 'ended') {
    return NextResponse.json(
      { error: 'Profile is already in the founding program' },
      { status: 409 },
    )
  }

  const isReactivation = existing?.status === 'ended'
  const joinedAt = new Date().toISOString()
  let enrollError: { message: string } | null = null

  if (isReactivation) {
    const { error } = await admin
      .from('founding_creators')
      .update({
        status: 'active',
        source,
        notes,
        joined_at: joinedAt,
      })
      .eq('profile_id', profile.id)
    enrollError = error
  } else {
    const { error } = await admin.from('founding_creators').insert({
      profile_id: profile.id,
      status: 'active',
      source,
      notes,
      joined_at: joinedAt,
    })
    enrollError = error
  }

  if (enrollError) {
    console.error('[admin/founding-creators] POST enroll', enrollError.message)
    return NextResponse.json({ error: enrollError.message }, { status: 500 })
  }

  const delivery = isReactivation
    ? await deliverFoundingReactivation(admin, profile.id, joinedAt)
    : await deliverFoundingFirstActivation(admin, profile.id)

  if (!isFoundingDeliveryOk(delivery)) {
    return NextResponse.json(
      {
        error: isReactivation
          ? 'Reactivated enrollment saved but reactivation message could not be delivered'
          : 'Enrolled but founding welcome could not be delivered',
        lifecycle: isReactivation ? 'reactivation' : 'first_activation',
        delivery,
      },
      { status: 500 },
    )
  }

  return NextResponse.json({
    ok: true,
    username: profile.username,
    lifecycle: isReactivation ? 'reactivation' : 'first_activation',
    delivery: {
      notification: delivery.notification,
      message: delivery.message,
      messageId: delivery.messageId,
      eventKey: delivery.eventKey,
    },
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

  const endedAt = new Date().toISOString()

  const { data: updated, error } = await admin
    .from('founding_creators')
    .update({ status: 'ended' })
    .eq('profile_id', profile.id)
    .neq('status', 'ended')
    .select('profile_id, status')
    .maybeSingle()

  if (error) {
    console.error('[admin/founding-creators] PATCH', error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!updated) {
    return NextResponse.json(
      { error: 'No active founding enrollment for this profile' },
      { status: 404 },
    )
  }

  const delivery = await deliverFoundingProgramEnded(admin, profile.id, endedAt)
  if (!isFoundingDeliveryOk(delivery)) {
    return NextResponse.json(
      {
        error: 'Membership ended in the database but end notification could not be delivered',
        lifecycle: 'ended',
        delivery,
      },
      { status: 500 },
    )
  }

  return NextResponse.json({
    ok: true,
    username: profile.username,
    status: 'ended',
    lifecycle: 'ended',
    delivery: {
      notification: delivery.notification,
      message: delivery.message,
      messageId: delivery.messageId,
      eventKey: delivery.eventKey,
    },
  })
}