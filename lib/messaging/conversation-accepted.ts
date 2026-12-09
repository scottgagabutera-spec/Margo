import { isMargoBrandUsername } from '../margo-brand-account.ts'

/**
 * Whether a DM thread belongs in Inbox (vs Requests).
 * Matches product rule in hooks/useMessaging — keep in sync.
 */
export function isConversationAccepted(
  mutualFollow: boolean,
  viewerHasReplied: boolean,
  otherUsername: string,
): boolean {
  return mutualFollow || viewerHasReplied || isMargoBrandUsername(otherUsername)
}