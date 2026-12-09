import { NextRequest, NextResponse } from 'next/server'
import { assertAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { FOUNDING_CREATOR_MESSAGES } from '@/lib/founding-creators/messages'
import { deliverFoundingCreatorEvent } from '@/lib/founding-creators/notify'
import { sendFoundingWelcomeMessage } from '@/lib/founding-creators/welcome-message'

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

  let enrollError: { message: string } | null = null

  if (existing?.status === 'ended') {
    const { error } = await admin
      .from('founding_creators')
      .update({
        status: 'active',
        source,
        notes,
        joined_at: new Date().toISOString(),
      })
      .eq('profile_id', profile.id)
    enrollError = error
  } else {
    const { error } = await admin.from('founding_creators').insert({
      profile_id: profile.id,
      status: 'active',
      source,
      notes,
    })
    enrollError = error
  }

  if (enrollError) {
    console.error('[admin/founding-creators] POST enroll', enrollError.message)
    return NextResponse.json({ error: enrollError.message }, { status: 500 })
  }

  const welcomeMessage = await sendFoundingWelcomeMessage(admin, profile.id)
  let welcomeChannel: string = welcomeMessage
  if (welcomeMessage === 'no_system_sender' || welcomeMessage === 'failed') {
    const welcome = await deliverFoundingCreatorEvent(
      admin,
      profile.id,
      'welcome',
      FOUNDING_CREATOR_MESSAGES.welcome,
    )
    welcomeChannel = welcome
    if (welcome === 'failed') {
      return NextResponse.json(
        { error: 'Enrolled but welcome could not be delivered' },
        { status: 500 },
      )
    }
  }

  return NextResponse.json({
    ok: true,
    username: profile.username,
    welcome: welcomeChannel,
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

  return NextResponse.json({ ok: true, username: profile.username, status: 'ended' })
}