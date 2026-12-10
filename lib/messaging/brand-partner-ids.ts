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
 * Fixed production profile ids only — usernames are not used for classification.
 */
export function buildBrandPartnerIdSet(
  _profiles: ProfilePartnerSeed[] | null | undefined,
  _messages: MessagePartnerSeed[],
  _viewerId: string,
): Set<string> {
  return new Set(OFFICIAL_MESSAGING_SENDER_PROFILE_IDS)
}