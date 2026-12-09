import type { SupabaseClient } from '@supabase/supabase-js'
import { deliverFoundingWelcomeActivation } from './welcome-activation.ts'

export type SendFoundingWelcomeMessageResult =
  | 'sent'
  | 'skipped'
  | 'no_system_sender'
  | 'failed'

/** @deprecated Prefer deliverFoundingWelcomeActivation for dual delivery. */
export async function sendFoundingWelcomeMessage(
  admin: SupabaseClient,
  profileId: string,
): Promise<SendFoundingWelcomeMessageResult> {
  const result = await deliverFoundingWelcomeActivation(admin, profileId)
  if (result.message === 'no_system_sender') return 'no_system_sender'
  if (result.message === 'sent') return 'sent'
  if (result.message === 'skipped') return 'skipped'
  if (result.message === 'failed') return 'failed'
  return result.notification === 'failed' ? 'failed' : 'skipped'
}