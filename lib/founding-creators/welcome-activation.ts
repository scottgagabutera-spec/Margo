import type { SupabaseClient } from '@supabase/supabase-js'
import {
  deliverFoundingFirstActivation,
  FOUNDING_WELCOME_EVENT_KEY,
  markMessageAlertReadForDm,
  resolveOfficialMessagingSenderId,
  type WelcomeChannelStatus,
} from './lifecycle-delivery.ts'

export { FOUNDING_WELCOME_EVENT_KEY, markMessageAlertReadForDm, type WelcomeChannelStatus }

export type DeliverFoundingWelcomeActivationResult = {
  notification: WelcomeChannelStatus
  message: WelcomeChannelStatus
  messageId: string | null
}

export async function resolveMargoSystemProfileId(
  admin: SupabaseClient,
): Promise<string | null> {
  return resolveOfficialMessagingSenderId(admin)
}

/**
 * First-time welcome delivery (cron backfill + first admin activation).
 * Reactivations use deliverFoundingReactivation with a per-cycle event key.
 */
export async function deliverFoundingWelcomeActivation(
  admin: SupabaseClient,
  profileId: string,
): Promise<DeliverFoundingWelcomeActivationResult> {
  const result = await deliverFoundingFirstActivation(admin, profileId)
  return {
    notification: result.notification,
    message: result.message,
    messageId: result.messageId,
  }
}