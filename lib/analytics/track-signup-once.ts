import { trackEvent } from '@/lib/analytics/track'
import {
  isNewAuthUserForSignup,
  signupTrackedStorageKey,
} from '@/lib/analytics/signup-once-logic'

export { isNewAuthUserForSignup, SIGNUP_TRACK_MAX_AGE_MS, signupTrackedStorageKey } from '@/lib/analytics/signup-once-logic'

export function hasRecordedSignup(userId: string): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(signupTrackedStorageKey(userId)) === '1'
  } catch {
    return false
  }
}

function markSignupRecorded(userId: string): void {
  try {
    window.sessionStorage.setItem(signupTrackedStorageKey(userId), '1')
  } catch {
    /* private mode */
  }
}

export function trackSignupOnce(
  userId: string,
  method: string,
  createdAtIso?: string,
  options?: { force?: boolean },
): boolean {
  if (!userId || hasRecordedSignup(userId)) return false
  if (!options?.force && createdAtIso && !isNewAuthUserForSignup(createdAtIso)) return false
  if (!options?.force && !createdAtIso) return false
  trackEvent('signup', { method })
  markSignupRecorded(userId)
  return true
}