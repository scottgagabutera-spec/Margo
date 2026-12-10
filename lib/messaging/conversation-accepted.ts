/**
 * Whether a DM thread belongs in Inbox (vs Requests).
 * Matches product rule in hooks/useMessaging — keep in sync.
 *
 * Official Margo senders are identified by fixed profile id in brandPartnerIds only.
 */
export function isConversationAccepted(
  mutualFollow: boolean,
  viewerHasReplied: boolean,
  _otherUsername: string | null | undefined,
  otherUserId?: string | null,
  brandPartnerIds?: ReadonlySet<string> | null,
): boolean {
  if (mutualFollow || viewerHasReplied) return true
  if (otherUserId && brandPartnerIds?.has(otherUserId)) return true
  return false
}