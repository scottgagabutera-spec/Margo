export const SIGNUP_ALREADY_CONFIRMED_CODE = 'already_confirmed'

/** True when signUp failed because email is taken by a confirmed account. */
export function resendSignupIndicatesConfirmedAccount(message: string | undefined | null): boolean {
  const msg = (message || '').toLowerCase()
  return msg.includes('already confirmed') || msg.includes('email address is already')
}