import type { SupabaseClient } from '@supabase/supabase-js'
import { isTestAccountResetAllowed } from './test-account-reset-allowlist.ts'

export type FollowEdgeRow = {
  /** Composite edge key (follows has no surrogate id). */
  edge_id: string
  follower_id: string
  followee_id: string
  status: string
}

export type TestAccountResetCounts = {
  founding_creator_events: number
  founding_creators: number
  notifications: number
  messages: number
  follow_edges: number
}

export type TestAccountResetPreview = TestAccountResetCounts & {
  follow_edges_detail: FollowEdgeRow[]
}

export class TestAccountResetRefusedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestAccountResetRefusedError'
  }
}

export class TestAccountResetStepError extends Error {
  readonly step: string

  constructor(step: string, message: string) {
    super(message)
    this.name = 'TestAccountResetStepError'
    this.step = step
  }
}

async function countFor(
  admin: SupabaseClient,
  profileId: string,
  mode: 'founding_events' | 'founding' | 'notifications' | 'messages' | 'follows',
): Promise<number> {
  if (mode === 'founding_events') {
    const { count, error } = await admin
      .from('founding_creator_events')
      .select('profile_id', { count: 'exact', head: true })
      .eq('profile_id', profileId)
    if (error) throw new Error(error.message)
    return count ?? 0
  }
  if (mode === 'founding') {
    const { count, error } = await admin
      .from('founding_creators')
      .select('profile_id', { count: 'exact', head: true })
      .eq('profile_id', profileId)
    if (error) throw new Error(error.message)
    return count ?? 0
  }
  if (mode === 'notifications') {
    const { count, error } = await admin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .or(`recipient_id.eq.${profileId},actor_id.eq.${profileId}`)
    if (error) throw new Error(error.message)
    return count ?? 0
  }
  if (mode === 'follows') {
    const { count, error } = await admin
      .from('follows')
      .select('follower_id', { count: 'exact', head: true })
      .or(`follower_id.eq.${profileId},followee_id.eq.${profileId}`)
    if (error) throw new Error(error.message)
    return count ?? 0
  }
  const { count, error } = await admin
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .or(`sender_id.eq.${profileId},recipient_id.eq.${profileId}`)
  if (error) throw new Error(error.message)
  return count ?? 0
}

async function loadFollowEdges(
  admin: SupabaseClient,
  profileId: string,
): Promise<FollowEdgeRow[]> {
  const { data, error } = await admin
    .from('follows')
    .select('follower_id, followee_id, status')
    .or(`follower_id.eq.${profileId},followee_id.eq.${profileId}`)
  if (error) throw new Error(error.message)
  return (data || []).map((row) => ({
    edge_id: `${row.follower_id as string}:${row.followee_id as string}`,
    follower_id: row.follower_id as string,
    followee_id: row.followee_id as string,
    status: row.status as string,
  }))
}

export async function previewTestAccountCommsReset(
  admin: SupabaseClient,
  profileId: string,
): Promise<TestAccountResetPreview> {
  assertTestAccountResetAllowed(profileId)
  const follow_edges_detail = await loadFollowEdges(admin, profileId)
  const [founding_creator_events, founding_creators, notifications, messages, follow_edges] =
    await Promise.all([
      countFor(admin, profileId, 'founding_events'),
      countFor(admin, profileId, 'founding'),
      countFor(admin, profileId, 'notifications'),
      countFor(admin, profileId, 'messages'),
      countFor(admin, profileId, 'follows'),
    ])
  return {
    founding_creator_events,
    founding_creators,
    notifications,
    messages,
    follow_edges,
    follow_edges_detail,
  }
}

export function assertTestAccountResetAllowed(profileId: string): void {
  if (!isTestAccountResetAllowed(profileId)) {
    throw new TestAccountResetRefusedError('Profile id is not on the supervised test reset allowlist')
  }
}

async function runStep(step: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn()
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    throw new TestAccountResetStepError(step, message)
  }
}

/**
 * Clears comms + founding for one allowlisted test account.
 * Founding enrollment and profile flags are cleared last. Each step is idempotent.
 * Not atomic — safe to re-run after a partial failure.
 */
export async function executeTestAccountCommsReset(
  admin: SupabaseClient,
  profileId: string,
): Promise<TestAccountResetPreview> {
  assertTestAccountResetAllowed(profileId)
  const before = await previewTestAccountCommsReset(admin, profileId)

  await runStep('messages', async () => {
    const { error } = await admin
      .from('messages')
      .delete()
      .or(`sender_id.eq.${profileId},recipient_id.eq.${profileId}`)
    if (error) throw new Error(error.message)
  })

  await runStep('notifications', async () => {
    const { error } = await admin
      .from('notifications')
      .delete()
      .or(`recipient_id.eq.${profileId},actor_id.eq.${profileId}`)
    if (error) throw new Error(error.message)
  })

  await runStep('follows', async () => {
    const { error } = await admin
      .from('follows')
      .delete()
      .or(`follower_id.eq.${profileId},followee_id.eq.${profileId}`)
    if (error) throw new Error(error.message)
  })

  await runStep('founding_creator_events', async () => {
    const { error } = await admin.from('founding_creator_events').delete().eq('profile_id', profileId)
    if (error) throw new Error(error.message)
  })

  await runStep('founding_creators', async () => {
    const { error } = await admin.from('founding_creators').delete().eq('profile_id', profileId)
    if (error) throw new Error(error.message)
  })

  await runStep('profiles_founding_flags', async () => {
    const { error } = await admin
      .from('profiles')
      .update({
        is_founding_creator: false,
        founding_creator_since: null,
      })
      .eq('id', profileId)
    if (error) throw new Error(error.message)
  })

  return before
}