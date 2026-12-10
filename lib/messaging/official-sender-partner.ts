import { OFFICIAL_MESSAGING_SENDER_PROFILE_IDS } from './official-sender-profile-ids.ts'

/** Canonical @handle for official Margo DMs (production brand account). */
export const OFFICIAL_MESSAGING_PARTNER_USERNAME = 'trymargo'

export const OFFICIAL_MESSAGING_PARTNER_DISPLAY_NAME = 'Margo'

export function isOfficialMessagingPartnerId(profileId: string | null | undefined): boolean {
  if (!profileId) return false
  return OFFICIAL_MESSAGING_SENDER_PROFILE_IDS.includes(profileId)
}

export type OfficialPartnerConversationSeed = {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
}

/** Hydration fallback when RLS hides the brand profile in an early fetch batch. */
export function officialMessagingPartnerConversation(
  partnerId: string,
): OfficialPartnerConversationSeed | null {
  if (!isOfficialMessagingPartnerId(partnerId)) return null
  return {
    id: partnerId,
    username: OFFICIAL_MESSAGING_PARTNER_USERNAME,
    displayName: OFFICIAL_MESSAGING_PARTNER_DISPLAY_NAME,
    avatarUrl: null,
  }
}