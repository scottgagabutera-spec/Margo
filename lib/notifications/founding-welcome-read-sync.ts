import type { SupabaseClient } from '@supabase/supabase-js'

const ISO_READ = () => new Date().toISOString()

/** Idempotent: mark generic message alerts tied to these message rows. */
export async function markMessageNotificationsReadForMessageIds(
  supabase: SupabaseClient,
  recipientId: string,
  messageIds: string[],
): Promise<void> {
  const ids = [...new Set(messageIds.filter(Boolean))]
  if (ids.length === 0) return
  const now = ISO_READ()
  await supabase
    .from('notifications')
    .update({ read_at: now })
    .eq('recipient_id', recipientId)
    .eq('type', 'message')
    .in('message_id', ids)
    .is('read_at', null)

  for (const id of ids) {
    await supabase
      .from('notifications')
      .update({ read_at: now })
      .eq('recipient_id', recipientId)
      .eq('type', 'founding_creator')
      .filter('data->>message_id', 'eq', id)
      .is('read_at', null)
  }
}

/** Idempotent: mark linked welcome DM read when member opens the Founding notification. */
export async function markMessagesReadForMessageIds(
  supabase: SupabaseClient,
  recipientId: string,
  messageIds: string[],
): Promise<void> {
  const ids = [...new Set(messageIds.filter(Boolean))]
  if (ids.length === 0) return
  const now = ISO_READ()
  await supabase
    .from('messages')
    .update({ read_at: now })
    .eq('recipient_id', recipientId)
    .in('id', ids)
    .is('read_at', null)
}