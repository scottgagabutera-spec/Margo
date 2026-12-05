/**
 * Shorts shelf + pager gate. Default paused (coming soon).
 *
 * Set in Vercel (triggers env-only redeploy, no git change):
 * - `NEXT_PUBLIC_MARGO_FEED_SHORTS_ENABLED=true` → pager + shelf data on
 * - Unset / anything else → coming soon UI, shorts hooks stay disabled
 */
export function parseFeedShortsEnabledEnv(raw: string | undefined): boolean {
  const v = raw?.trim().toLowerCase()
  return v === 'true' || v === '1' || v === 'yes'
}

export function isFeedShortsEnabledFromEnv(): boolean {
  return parseFeedShortsEnabledEnv(process.env.NEXT_PUBLIC_MARGO_FEED_SHORTS_ENABLED)
}

/** Inverted for callers that branch on "coming soon". */
export function isFeedShortsComingSoon(): boolean {
  return !isFeedShortsEnabledFromEnv()
}