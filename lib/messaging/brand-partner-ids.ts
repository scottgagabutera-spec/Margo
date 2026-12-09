import { isMargoBrandUsername } from '../margo-brand-account.ts'
import { FOUNDING_CREATOR_MESSAGES } from '../founding-creators/messages.ts'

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
 * Uses hydrated profile rows when present and founding-welcome sender ids
 * when the app never received a username (RLS miss / stale list).
 */
export function buildBrandPartnerIdSet(
  profiles: ProfilePartnerSeed[] | null | undefined,
  messages: MessagePartnerSeed[],
  viewerId: string,
): Set<string> {
  const ids = new Set<string>()
  for (const p of profiles || []) {
    if (p.id && isMargoBrandUsername(p.username)) ids.add(p.id)
  }
  const welcomeBody = FOUNDING_CREATOR_MESSAGES.welcome
  for (const m of messages) {
    if (
      m.recipient_id === viewerId
      && m.sender_id !== viewerId
      && m.body === welcomeBody
    ) {
      ids.add(m.sender_id)
    }
  }
  return ids
}