import { OFFICIAL_MESSAGING_PARTNER_USERNAME } from '../messaging/official-sender-partner.ts'

export type FoundingCreatorNotificationNav = {
  messageId?: string | null
}

/**
 * Opens the official Margo DM thread in Messages, optionally focusing one row.
 */
export function foundingCreatorNotificationHref(
  opts?: FoundingCreatorNotificationNav | string | null,
): string {
  const messageId =
    typeof opts === 'string' || opts === null || opts === undefined
      ? null
      : opts.messageId
  const base = `/messages/${OFFICIAL_MESSAGING_PARTNER_USERNAME}`
  const mid = typeof messageId === 'string' ? messageId.trim() : ''
  if (mid) return `${base}?mid=${encodeURIComponent(mid)}`
  return base
}