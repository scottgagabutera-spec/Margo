/** New account window — OAuth redirect latency + clock skew. */
export const SIGNUP_TRACK_MAX_AGE_MS = 10 * 60 * 1000

export const SIGNUP_TRACKED_STORAGE_PREFIX = 'margo_signup_tracked_'

export function signupTrackedStorageKey(userId: string): string {
  return `${SIGNUP_TRACKED_STORAGE_PREFIX}${userId}`
}

export function isNewAuthUserForSignup(createdAtIso: string | undefined, nowMs = Date.now()): boolean {
  if (!createdAtIso) return false
  const t = Date.parse(createdAtIso)
  if (!Number.isFinite(t)) return false
  return nowMs - t <= SIGNUP_TRACK_MAX_AGE_MS
}