import type { SupabaseClient } from '@supabase/supabase-js'

export type DeliverFoundingCreatorEventResult =
  | 'sent'
  | 'skipped'
  | 'pending'
  | 'failed'

/**
 * Reserve `event_key` then deliver the in-app notification. If the event row already
 * exists but no matching notification was stored, the notification insert is retried.
 */
export async function deliverFoundingCreatorEvent(
  admin: SupabaseClient,
  profileId: string,
  eventKey: string,
  body: string,
  messageId?: string | null,
): Promise<DeliverFoundingCreatorEventResult> {
  const { error: insErr } = await admin.from('founding_creator_events').insert({
    profile_id: profileId,
    event_key: eventKey,
  })
  if (insErr) {
    if (insErr.code !== '23505') {
      console.error('[founding-creators/notify] event insert', eventKey, insErr.message)
      return 'failed'
    }
  }

  const { data: existing, error: findErr } = await admin
    .from('notifications')
    .select('id')
    .eq('recipient_id', profileId)
    .eq('type', 'founding_creator')
    .filter('data->>kind', 'eq', eventKey)
    .limit(1)
    .maybeSingle()

  if (findErr) {
    console.error('[founding-creators/notify] notification lookup', eventKey, findErr.message)
    return 'failed'
  }
  if (existing?.id) return 'skipped'

  const payload: { kind: string; body: string; message_id?: string } = {
    kind: eventKey,
    body,
  }
  if (messageId) payload.message_id = messageId

  const { error: nErr } = await admin.from('notifications').insert({
    recipient_id: profileId,
    type: 'founding_creator',
    actor_id: null,
    data: payload,
  })
  if (nErr) {
    console.error('[founding-creators/notify] notification insert', eventKey, nErr.message)
    return 'pending'
  }
  return 'sent'
}