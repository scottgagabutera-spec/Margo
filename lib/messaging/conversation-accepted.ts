import { isMargoBrandUsername } from '../margo-brand-account.ts'

/**
 * Whether a DM thread belongs in Inbox (vs Requests).
 * Matches product rule in hooks/useMessaging — keep in sync.
 */
export function isConversationAccepted(
  mutualFollow: boolean,
  viewerHasReplied: boolean,
  otherUsername: string | null | undefined,
  otherUserId?: string | null,
  brandPartnerIds?: ReadonlySet<string> | null,
): boolean {
  if (mutualFollow || viewerHasReplied) return true
  if (isMargoBrandUsername(otherUsername)) return true
  if (otherUserId && brandPartnerIds?.has(otherUserId)) return true
  return false
}