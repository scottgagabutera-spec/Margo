/**
 * Official Margo messaging senders (Inbox, not Requests).
 * Public profile ids — not secrets. Keep in sync with production brand accounts.
 *
 * Production (Dec 2026): only @trymargo exists; reserved @margo has no profile row yet.
 */
export const OFFICIAL_MESSAGING_SENDER_PROFILE_IDS: readonly string[] = [
  '063d94b6-9460-43b3-9c4a-91fa8fe9f635', // @trymargo
] as const

export function isOfficialMessagingSenderProfileId(profileId: string | null | undefined): boolean {
  if (!profileId) return false
  return OFFICIAL_MESSAGING_SENDER_PROFILE_IDS.includes(profileId)
}