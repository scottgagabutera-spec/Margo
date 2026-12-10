import type { SupabaseClient } from '@supabase/supabase-js'
import { OFFICIAL_MESSAGING_SENDER_PROFILE_IDS } from '../messaging/official-sender-profile-ids.ts'
import { isMargoBrandUsername } from '../margo-brand-account.ts'
import { FOUNDING_CREATOR_MESSAGES } from './messages.ts'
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

/** App `joined_at` may be a few ms ahead of Postgres `messages.created_at` on insert. */
const CYCLE_ANCHOR_CREATED_AT_SKEW_MS = 5000

function cycleAnchorCreatedAtLowerBound(cycleAnchorIso: string): string {
  return new Date(new Date(cycleAnchorIso).getTime() - CYCLE_ANCHOR_CREATED_AT_SKEW_MS).toISOString()
}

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

function channelComplete(status: WelcomeChannelStatus): boolean {
  return status === 'sent' || status === 'skipped'
}

export function isFoundingDeliveryOk(result: FoundingLifecycleDeliveryResult): boolean {
  return channelComplete(result.notification) && channelComplete(result.message)
}

export function isFoundingDeliveryAlreadyDelivered(
  result: FoundingLifecycleDeliveryResult,
): boolean {
  return result.notification === 'skipped' && result.message === 'skipped'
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

async function findLifecycleMessageForCycle(
  admin: SupabaseClient,
  profileId: string,
  senderId: string,
  body: string,
  cycleAnchorIso: string | null,
  linkedMessageId?: string | null,
): Promise<{ id: string } | null> {
  if (linkedMessageId) {
    const { data, error } = await admin
      .from('messages')
      .select('id')
      .eq('id', linkedMessageId)
      .eq('recipient_id', profileId)
      .maybeSingle()
    if (error) {
      console.error('[founding-creators/lifecycle-delivery] linked message lookup', error.message)
      return null
    }
    if (data?.id) return { id: data.id as string }
  }

  let query = admin
    .from('messages')
    .select('id, created_at')
    .eq('recipient_id', profileId)
    .eq('sender_id', senderId)
    .eq('body', body)

  if (cycleAnchorIso) {
    query = query.gte('created_at', cycleAnchorCreatedAtLowerBound(cycleAnchorIso))
  }

  const { data, error } = await query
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

async function insertFoundingNotificationIfMissing(
  admin: SupabaseClient,
  profileId: string,
  eventKey: string,
  body: string,
  messageId: string | null,
): Promise<WelcomeChannelStatus> {
  const existing = await findLifecycleNotification(admin, profileId, eventKey)
  if (existing?.id) {
    if (messageId) {
      await patchNotificationMessageLink(
        admin,
        existing.id,
        eventKey,
        existing.data,
        body,
        messageId,
      )
    }
    return 'skipped'
  }

  const payload: { kind: string; body: string; message_id?: string } = {
    kind: eventKey,
    body,
  }
  if (messageId) payload.message_id = messageId

  const { error } = await admin.from('notifications').insert({
    recipient_id: profileId,
    type: 'founding_creator',
    actor_id: null,
    data: payload,
  })
  if (error) {
    console.error('[founding-creators/lifecycle-delivery] notification insert', eventKey, error.message)
    return 'pending'
  }
  return 'sent'
}

type LifecycleDeliverArgs = {
  eventKey: string
  body: string
  /** Inclusive lower bound for cycle-scoped DM dedupe (omit for lifetime welcome only). */
  cycleAnchorIso: string | null
}

async function deliverFoundingLifecycleChannels(
  admin: SupabaseClient,
  profileId: string,
  args: LifecycleDeliverArgs,
): Promise<FoundingLifecycleDeliveryResult> {
  const { eventKey, body, cycleAnchorIso } = args

  const eventState = await reserveEventKey(admin, profileId, eventKey)
  if (eventState === 'failed') {
    return { notification: 'failed', message: 'failed', messageId: null, eventKey }
  }

  const senderId = await resolveOfficialMessagingSenderId(admin)
  const existingNotification = await findLifecycleNotification(admin, profileId, eventKey)
  const linkedId = existingNotification?.data?.message_id ?? null

  let messageId: string | null = null
  let messageStatus: WelcomeChannelStatus = 'no_system_sender'

  if (senderId) {
    const existingMessage = await findLifecycleMessageForCycle(
      admin,
      profileId,
      senderId,
      body,
      cycleAnchorIso,
      linkedId,
    )
    if (existingMessage?.id) {
      messageId = existingMessage.id
      messageStatus = 'skipped'
    } else {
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
        const again = await findLifecycleMessageForCycle(
          admin,
          profileId,
          senderId,
          body,
          cycleAnchorIso,
          linkedId,
        )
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
  }

  const notificationStatus = await insertFoundingNotificationIfMissing(
    admin,
    profileId,
    eventKey,
    body,
    messageId,
  )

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
  cycleJoinedAtIso?: string | null,
): Promise<FoundingLifecycleDeliveryResult> {
  return deliverFoundingLifecycleChannels(admin, profileId, {
    eventKey: FOUNDING_WELCOME_EVENT_KEY,
    body: FOUNDING_CREATOR_MESSAGES.welcome,
    cycleAnchorIso: cycleJoinedAtIso ?? null,
  })
}

/** End of active cycle — keyed to the cycle's persisted joined_at. */
export async function deliverFoundingProgramEnded(
  admin: SupabaseClient,
  profileId: string,
  cycleJoinedAtIso: string,
): Promise<FoundingLifecycleDeliveryResult> {
  const eventKey = foundingCycleEventKey('program_ended', cycleJoinedAtIso)
  return deliverFoundingLifecycleChannels(admin, profileId, {
    eventKey,
    body: FOUNDING_CREATOR_MESSAGES.program_ended,
    cycleAnchorIso: cycleJoinedAtIso,
  })
}

/** Reactivation — keyed to the new persisted joined_at. */
export async function deliverFoundingReactivation(
  admin: SupabaseClient,
  profileId: string,
  joinedAtIso: string,
): Promise<FoundingLifecycleDeliveryResult> {
  const eventKey = foundingCycleEventKey('reactivated', joinedAtIso)
  return deliverFoundingLifecycleChannels(admin, profileId, {
    eventKey,
    body: FOUNDING_CREATOR_MESSAGES.reactivated,
    cycleAnchorIso: joinedAtIso,
  })
}

async function hasPriorProgramEndEvent(
  admin: SupabaseClient,
  profileId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from('founding_creator_events')
    .select('event_key')
    .eq('profile_id', profileId)
    .like('event_key', 'program_ended_%')
    .limit(1)
    .maybeSingle()
  if (error) {
    console.error('[founding-creators/lifecycle-delivery] program_ended lookup', error.message)
    return false
  }
  return Boolean(data?.event_key)
}

/** Retry delivery for an already-active member — welcome on first cycle only. */
export async function deliverActiveCycleRedelivery(
  admin: SupabaseClient,
  profileId: string,
  joinedAtIso: string,
): Promise<{ result: FoundingLifecycleDeliveryResult; lifecycle: 'first_activation' | 'reactivation' }> {
  const reactivationKey = foundingCycleEventKey('reactivated', joinedAtIso)
  const { data: reactivationEvent } = await admin
    .from('founding_creator_events')
    .select('event_key')
    .eq('profile_id', profileId)
    .eq('event_key', reactivationKey)
    .maybeSingle()

  const existingReactivationNotif = await findLifecycleNotification(admin, profileId, reactivationKey)
  const priorEnd = await hasPriorProgramEndEvent(admin, profileId)

  const useReactivation =
    Boolean(reactivationEvent?.event_key)
    || Boolean(existingReactivationNotif)
    || priorEnd

  if (useReactivation) {
    const result = await deliverFoundingReactivation(admin, profileId, joinedAtIso)
    return { result, lifecycle: 'reactivation' }
  }

  const result = await deliverFoundingFirstActivation(admin, profileId, joinedAtIso)
  return { result, lifecycle: 'first_activation' }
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