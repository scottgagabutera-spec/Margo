import type { SupabaseClient } from '@supabase/supabase-js'
import { isMargoBrandUsername } from '../margo-brand-account.ts'
import { FOUNDING_CREATOR_MESSAGES } from './messages.ts'

const BRAND_USERNAMES = ['margo', 'trymargo']

export type SendFoundingWelcomeMessageResult =
  | 'sent'
  | 'skipped'
  | 'no_system_sender'
  | 'failed'

async function resolveMargoSystemProfileId(
  admin: SupabaseClient,
): Promise<string | null> {
  for (const username of BRAND_USERNAMES) {
    const { data, error } = await admin
      .from('profiles')
      .select('id, username')
      .eq('username', username)
      .maybeSingle()
    if (error) {
      console.error('[founding-creators/welcome-message] profile lookup', error.message)
      return null
    }
    if (data?.id && isMargoBrandUsername(data.username)) return data.id
  }
  return null
}

/** Reserve welcome event key without a duplicate notification (cron idempotency). */
async function reserveWelcomeEventKey(
  admin: SupabaseClient,
  profileId: string,
): Promise<'reserved' | 'skipped' | 'failed'> {
  const { error } = await admin.from('founding_creator_events').insert({
    profile_id: profileId,
    event_key: 'welcome',
  })
  if (error) {
    if (error.code === '23505') return 'skipped'
    console.error('[founding-creators/welcome-message] event insert', error.message)
    return 'failed'
  }
  return 'reserved'
}

/**
 * Deliver founding welcome as a persistent DM from the official Margo account.
 * Skips the parallel in-app notification to avoid double Hub badges.
 */
export async function sendFoundingWelcomeMessage(
  admin: SupabaseClient,
  profileId: string,
): Promise<SendFoundingWelcomeMessageResult> {
  const senderId = await resolveMargoSystemProfileId(admin)
  if (!senderId) return 'no_system_sender'

  const eventState = await reserveWelcomeEventKey(admin, profileId)
  if (eventState === 'failed') return 'failed'
  if (eventState === 'skipped') return 'skipped'

  const { error } = await admin.from('messages').insert({
    sender_id: senderId,
    recipient_id: profileId,
    body: FOUNDING_CREATOR_MESSAGES.welcome,
  })
  if (error) {
    console.error('[founding-creators/welcome-message] message insert', error.message)
    return 'failed'
  }
  return 'sent'
}