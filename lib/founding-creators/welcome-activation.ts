import type { SupabaseClient } from '@supabase/supabase-js'
import { isMargoBrandUsername } from '../margo-brand-account.ts'
import { FOUNDING_CREATOR_MESSAGES } from './messages.ts'
import { deliverFoundingCreatorEvent } from './notify.ts'

const BRAND_USERNAMES = ['margo', 'trymargo']
export const FOUNDING_WELCOME_EVENT_KEY = 'welcome'

type FoundingWelcomeData = {
  kind?: string
  body?: string
  message_id?: string
}

export type WelcomeChannelStatus = 'sent' | 'skipped' | 'failed' | 'pending' | 'no_system_sender'

export type DeliverFoundingWelcomeActivationResult = {
  notification: WelcomeChannelStatus
  message: WelcomeChannelStatus
  messageId: string | null
}

export async function resolveMargoSystemProfileId(
  admin: SupabaseClient,
): Promise<string | null> {
  for (const username of BRAND_USERNAMES) {
    const { data, error } = await admin
      .from('profiles')
      .select('id, username')
      .eq('username', username)
      .maybeSingle()
    if (error) {
      console.error('[founding-creators/welcome-activation] profile lookup', error.message)
      return null
    }
    if (data?.id && isMargoBrandUsername(data.username)) return data.id
  }
  return null
}

async function reserveWelcomeEventKey(
  admin: SupabaseClient,
  profileId: string,
): Promise<'reserved' | 'already' | 'failed'> {
  const { error } = await admin.from('founding_creator_events').insert({
    profile_id: profileId,
    event_key: FOUNDING_WELCOME_EVENT_KEY,
  })
  if (error) {
    if (error.code === '23505') return 'already'
    console.error('[founding-creators/welcome-activation] event insert', error.message)
    return 'failed'
  }
  return 'reserved'
}

async function findWelcomeNotification(
  admin: SupabaseClient,
  profileId: string,
): Promise<{ id: string; data: FoundingWelcomeData | null } | null> {
  const { data, error } = await admin
    .from('notifications')
    .select('id, data')
    .eq('recipient_id', profileId)
    .eq('type', 'founding_creator')
    .filter('data->>kind', 'eq', FOUNDING_WELCOME_EVENT_KEY)
    .limit(1)
    .maybeSingle()
  if (error) {
    console.error('[founding-creators/welcome-activation] notification lookup', error.message)
    return null
  }
  if (!data?.id) return null
  return {
    id: data.id as string,
    data: (data.data as FoundingWelcomeData) ?? null,
  }
}

async function findWelcomeMessage(
  admin: SupabaseClient,
  profileId: string,
  senderId: string,
): Promise<{ id: string } | null> {
  const { data, error } = await admin
    .from('messages')
    .select('id')
    .eq('recipient_id', profileId)
    .eq('sender_id', senderId)
    .eq('body', FOUNDING_CREATOR_MESSAGES.welcome)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) {
    console.error('[founding-creators/welcome-activation] message lookup', error.message)
    return null
  }
  return data?.id ? { id: data.id as string } : null
}

/** Idempotent: hide duplicate Hub signal from trg_notify_on_message. */
export async function markMessageAlertReadForDm(
  admin: SupabaseClient,
  recipientId: string,
  messageId: string,
): Promise<void> {
  const now = new Date().toISOString()
  await admin
    .from('notifications')
    .update({ read_at: now })
    .eq('recipient_id', recipientId)
    .eq('type', 'message')
    .eq('message_id', messageId)
    .is('read_at', null)
}

async function patchWelcomeNotificationMessageLink(
  admin: SupabaseClient,
  notificationId: string,
  existingData: FoundingWelcomeData | null,
  messageId: string,
): Promise<void> {
  if (existingData?.message_id === messageId) return
  await admin
    .from('notifications')
    .update({
      data: {
        kind: FOUNDING_WELCOME_EVENT_KEY,
        body: existingData?.body ?? FOUNDING_CREATOR_MESSAGES.welcome,
        message_id: messageId,
      },
    })
    .eq('id', notificationId)
}

/**
 * One activation event → Founding alert (profile) + persistent official DM.
 * Channels are independent; safe to retry without duplicate rows.
 */
export async function deliverFoundingWelcomeActivation(
  admin: SupabaseClient,
  profileId: string,
): Promise<DeliverFoundingWelcomeActivationResult> {
  const eventState = await reserveWelcomeEventKey(admin, profileId)
  if (eventState === 'failed') {
    return { notification: 'failed', message: 'failed', messageId: null }
  }

  const senderId = await resolveMargoSystemProfileId(admin)
  const [existingNotification, existingMessage] = await Promise.all([
    findWelcomeNotification(admin, profileId),
    senderId ? findWelcomeMessage(admin, profileId, senderId) : Promise.resolve(null),
  ])

  let messageId = existingMessage?.id ?? null
  let messageStatus: WelcomeChannelStatus = messageId ? 'skipped' : 'no_system_sender'

  if (!messageId && senderId) {
    const { data: inserted, error } = await admin
      .from('messages')
      .insert({
        sender_id: senderId,
        recipient_id: profileId,
        body: FOUNDING_CREATOR_MESSAGES.welcome,
      })
      .select('id')
      .maybeSingle()
    if (error) {
      const again = await findWelcomeMessage(admin, profileId, senderId)
      if (again?.id) {
        messageId = again.id
        messageStatus = 'skipped'
      } else {
        console.error('[founding-creators/welcome-activation] message insert', error.message)
        messageStatus = 'failed'
      }
    } else if (inserted?.id) {
      messageId = inserted.id as string
      messageStatus = 'sent'
    }
  }

  let notificationStatus: WelcomeChannelStatus

  if (existingNotification) {
    if (messageId) {
      await patchWelcomeNotificationMessageLink(
        admin,
        existingNotification.id,
        existingNotification.data,
        messageId,
      )
    }
    notificationStatus = 'skipped'
  } else {
    const delivered = await deliverFoundingCreatorEvent(
      admin,
      profileId,
      FOUNDING_WELCOME_EVENT_KEY,
      FOUNDING_CREATOR_MESSAGES.welcome,
      messageId,
    )
    notificationStatus = delivered
  }

  if (messageId) {
    await markMessageAlertReadForDm(admin, profileId, messageId)
  }

  return {
    notification: notificationStatus,
    message: messageStatus,
    messageId,
  }
}