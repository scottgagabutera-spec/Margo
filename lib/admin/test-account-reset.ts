import type { SupabaseClient } from '@supabase/supabase-js'
import { isTestAccountResetAllowed } from './test-account-reset-allowlist.ts'

export type TestAccountResetCounts = {
  founding_creator_events: number
  founding_creators: number
  notifications: number
  messages: number
}

export class TestAccountResetRefusedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestAccountResetRefusedError'
  }
}

async function countFor(
  admin: SupabaseClient,
  profileId: string,
  mode: 'founding_events' | 'founding' | 'notifications' | 'messages',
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
  const { count, error } = await admin
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .or(`sender_id.eq.${profileId},recipient_id.eq.${profileId}`)
  if (error) throw new Error(error.message)
  return count ?? 0
}

export async function previewTestAccountCommsReset(
  admin: SupabaseClient,
  profileId: string,
): Promise<TestAccountResetCounts> {
  assertTestAccountResetAllowed(profileId)
  const [founding_creator_events, founding_creators, notifications, messages] = await Promise.all([
    countFor(admin, profileId, 'founding_events'),
    countFor(admin, profileId, 'founding'),
    countFor(admin, profileId, 'notifications'),
    countFor(admin, profileId, 'messages'),
  ])
  return { founding_creator_events, founding_creators, notifications, messages }
}

export function assertTestAccountResetAllowed(profileId: string): void {
  if (!isTestAccountResetAllowed(profileId)) {
    throw new TestAccountResetRefusedError('Profile id is not on the supervised test reset allowlist')
  }
}

/**
 * Clears founding enrollment, event keys, notifications, and messages for one
 * allowlisted test account. Does not delete the profile, posts, or other members' rows.
 */
export async function executeTestAccountCommsReset(
  admin: SupabaseClient,
  profileId: string,
): Promise<TestAccountResetCounts> {
  assertTestAccountResetAllowed(profileId)
  const before = await previewTestAccountCommsReset(admin, profileId)

  {
    const { error } = await admin.from('founding_creator_events').delete().eq('profile_id', profileId)
    if (error) throw new Error(`[founding_creator_events] ${error.message}`)
  }
  {
    const { error } = await admin.from('founding_creators').delete().eq('profile_id', profileId)
    if (error) throw new Error(`[founding_creators] ${error.message}`)
  }
  {
    const { error } = await admin
      .from('notifications')
      .delete()
      .or(`recipient_id.eq.${profileId},actor_id.eq.${profileId}`)
    if (error) throw new Error(`[notifications] ${error.message}`)
  }
  {
    const { error } = await admin
      .from('messages')
      .delete()
      .or(`sender_id.eq.${profileId},recipient_id.eq.${profileId}`)
    if (error) throw new Error(`[messages] ${error.message}`)
  }

  const { error: profileErr } = await admin
    .from('profiles')
    .update({
      is_founding_creator: false,
      founding_creator_since: null,
    })
    .eq('id', profileId)
  if (profileErr) throw new Error(`[profiles founding flags] ${profileErr.message}`)

  return before
}