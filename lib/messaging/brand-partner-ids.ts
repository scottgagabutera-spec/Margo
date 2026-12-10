import { isMargoBrandUsername } from '../margo-brand-account.ts'
import { OFFICIAL_MESSAGING_SENDER_PROFILE_IDS } from './official-sender-profile-ids.ts'

export type MessagePartnerSeed = {
  sender_id: string
  recipient_id: string
  body: string
}

export type ProfilePartnerSeed = {
  id: string
  username?: string | null
}

/**
 * Partner ids that should land in Inbox as official Margo (not Requests).
 * Uses hydrated profile rows when present and fixed official sender profile ids.
 */
export function buildBrandPartnerIdSet(
  profiles: ProfilePartnerSeed[] | null | undefined,
  _messages: MessagePartnerSeed[],
  _viewerId: string,
): Set<string> {
  const ids = new Set<string>(OFFICIAL_MESSAGING_SENDER_PROFILE_IDS)
  for (const p of profiles || []) {
    if (p.id && isMargoBrandUsername(p.username)) ids.add(p.id)
    if (p.id && OFFICIAL_MESSAGING_SENDER_PROFILE_IDS.includes(p.id)) ids.add(p.id)
  }
  return ids
}