import type { SupabaseClient } from '@supabase/supabase-js'
import { OFFICIAL_MESSAGING_SENDER_PROFILE_IDS } from '../messaging/official-sender-profile-ids.ts'
import { isMargoBrandUsername } from '../margo-brand-account.ts'
import { FOUNDING_CREATOR_MESSAGES } from './messages.ts'
import { deliverFoundingCreatorEvent } from './notify.ts'
import { foundingCycleEventKey } from './lifecycle-event-keys.ts'

export type WelcomeChannelStatus = 'sent' | 'skipped' | 'failed' | 'pending' | 'no_system_sender'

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

export const FOUNDING_WELCOME_EVENT_KEY = 'welcome'

export type FoundingLifecycleDeliveryResult = {
  notification: WelcomeChannelStatus
  message: WelcomeChannelStatus
  messageId: string | null
  eventKey: string
}

type FoundingNotificationData = {
  kind?: string
  body?: string
  message_id?: string
}

async function reserveEventKey(
  admin: SupabaseClient,
  profileId: string,
  eventKey: string,
): Promise<'reserved' | 'already' | 'failed'> {
  const { error } = await admin.from('founding_creator_events').insert({
    profile_id: profileId,
    event_key: eventKey,
  })
  if (error) {
    if (error.code === '23505') return 'already'
    console.error('[founding-creators/lifecycle-delivery] event insert', eventKey, error.message)
    return 'failed'
  }
  return 'reserved'
}

async function findLifecycleNotification(
  admin: SupabaseClient,
  profileId: string,
  kind: string,
): Promise<{ id: string; data: FoundingNotificationData | null } | null> {
  const { data, error } = await admin
    .from('notifications')
    .select('id, data')
    .eq('recipient_id', profileId)
    .eq('type', 'founding_creator')
    .filter('data->>kind', 'eq', kind)
    .limit(1)
    .maybeSingle()
  if (error) {
    console.error('[founding-creators/lifecycle-delivery] notification lookup', kind, error.message)
    return null
  }
  if (!data?.id) return null
  return {
    id: data.id as string,
    data: (data.data as FoundingNotificationData) ?? null,
  }
}

async function findLifecycleMessage(
  admin: SupabaseClient,
  profileId: string,
  senderId: string,
  body: string,
): Promise<{ id: string } | null> {
  const { data, error } = await admin
    .from('messages')
    .select('id')
    .eq('recipient_id', profileId)
    .eq('sender_id', senderId)
    .eq('body', body)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) {
    console.error('[founding-creators/lifecycle-delivery] message lookup', error.message)
    return null
  }
  return data?.id ? { id: data.id as string } : null
}

async function patchNotificationMessageLink(
  admin: SupabaseClient,
  notificationId: string,
  kind: string,
  existingData: FoundingNotificationData | null,
  body: string,
  messageId: string,
): Promise<void> {
  if (existingData?.message_id === messageId) return
  await admin
    .from('notifications')
    .update({
      data: {
        kind,
        body: existingData?.body ?? body,
        message_id: messageId,
      },
    })
    .eq('id', notificationId)
}

async function deliverFoundingLifecycleChannels(
  admin: SupabaseClient,
  profileId: string,
  eventKey: string,
  body: string,
): Promise<FoundingLifecycleDeliveryResult> {
  const eventState = await reserveEventKey(admin, profileId, eventKey)
  if (eventState === 'failed') {
    return { notification: 'failed', message: 'failed', messageId: null, eventKey }
  }

  const senderId = await resolveOfficialMessagingSenderId(admin)
  const [existingNotification, existingMessage] = await Promise.all([
    findLifecycleNotification(admin, profileId, eventKey),
    senderId ? findLifecycleMessage(admin, profileId, senderId, body) : Promise.resolve(null),
  ])

  let messageId = existingMessage?.id ?? null
  let messageStatus: WelcomeChannelStatus = messageId ? 'skipped' : 'no_system_sender'

  if (!messageId && senderId) {
    const { data: inserted, error } = await admin
      .from('messages')
      .insert({
        sender_id: senderId,
        recipient_id: profileId,
        body,
      })
      .select('id')
      .maybeSingle()
    if (error) {
      const again = await findLifecycleMessage(admin, profileId, senderId, body)
      if (again?.id) {
        messageId = again.id
        messageStatus = 'skipped'
      } else {
        console.error('[founding-creators/lifecycle-delivery] message insert', error.message)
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
      await patchNotificationMessageLink(
        admin,
        existingNotification.id,
        eventKey,
        existingNotification.data,
        body,
        messageId,
      )
    }
    notificationStatus = 'skipped'
  } else {
    const delivered = await deliverFoundingCreatorEvent(
      admin,
      profileId,
      eventKey,
      body,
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
    eventKey,
  }
}

/** First enrollment — one welcome notification + DM (lifetime idempotent). */
export async function deliverFoundingFirstActivation(
  admin: SupabaseClient,
  profileId: string,
): Promise<FoundingLifecycleDeliveryResult> {
  return deliverFoundingLifecycleChannels(
    admin,
    profileId,
    FOUNDING_WELCOME_EVENT_KEY,
    FOUNDING_CREATOR_MESSAGES.welcome,
  )
}

/** After admin ends membership — one end notification + DM for this cycle. */
export async function deliverFoundingProgramEnded(
  admin: SupabaseClient,
  profileId: string,
  endedAtIso: string,
): Promise<FoundingLifecycleDeliveryResult> {
  const eventKey = foundingCycleEventKey('program_ended', endedAtIso)
  return deliverFoundingLifecycleChannels(
    admin,
    profileId,
    eventKey,
    FOUNDING_CREATOR_MESSAGES.program_ended,
  )
}

/** Reactivation after `ended` — new notification + DM keyed to this `joined_at`. */
export async function deliverFoundingReactivation(
  admin: SupabaseClient,
  profileId: string,
  joinedAtIso: string,
): Promise<FoundingLifecycleDeliveryResult> {
  const eventKey = foundingCycleEventKey('reactivated', joinedAtIso)
  return deliverFoundingLifecycleChannels(
    admin,
    profileId,
    eventKey,
    FOUNDING_CREATOR_MESSAGES.reactivated,
  )
}

export function isFoundingDeliveryOk(result: FoundingLifecycleDeliveryResult): boolean {
  const notifOk =
    result.notification === 'sent'
    || result.notification === 'skipped'
    || result.notification === 'pending'
  const msgOk = result.message === 'sent' || result.message === 'skipped'
  return notifOk && msgOk
}

/** Resolve official sender id from fixed profile ids first (authoritative for trust). */
export async function resolveOfficialMessagingSenderId(
  admin: SupabaseClient,
): Promise<string | null> {
  for (const officialId of OFFICIAL_MESSAGING_SENDER_PROFILE_IDS) {
    const { data, error } = await admin
      .from('profiles')
      .select('id, username')
      .eq('id', officialId)
      .maybeSingle()
    if (error) {
      console.error('[founding-creators/lifecycle-delivery] official id lookup', error.message)
      return null
    }
    if (data?.id) return data.id
  }
  for (const username of ['margo', 'trymargo']) {
    const { data, error } = await admin
      .from('profiles')
      .select('id, username')
      .eq('username', username)
      .maybeSingle()
    if (error) {
      console.error('[founding-creators/lifecycle-delivery] brand username lookup', error.message)
      return null
    }
    if (data?.id && isMargoBrandUsername(data.username)) return data.id
  }
  return null
}