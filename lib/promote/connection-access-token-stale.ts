/** True when access token is missing or within 60s of expiry. */
export function isPromoteAccessTokenStale(tokenExpiresAt: string | null | undefined): boolean {
  if (!tokenExpiresAt) return true
  const ms = Date.parse(tokenExpiresAt)
  if (Number.isNaN(ms)) return true
  return ms - Date.now() <= 60_000
}