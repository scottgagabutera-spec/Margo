/** User-facing copy for email confirmation (no em dash or en dash). */

export const CHECK_EMAIL_TITLE = 'Check your email'

export function checkEmailBody(email: string): string {
  return `We sent a link to ${email}. Tap it to finish.`
}

export const CHECK_EMAIL_RESEND_LABEL = 'Resend email'

export const CONFIRM_EMAIL_TITLE = 'Almost there'

export const CONFIRM_EMAIL_READY_LINE = 'One tap to finish.'

export const CONFIRM_EMAIL_BUTTON = 'Confirm my email'

export const CONFIRM_EMAIL_BUSY = 'Confirming'

export const CONFIRM_NAVIGATING_LABEL = 'Setting up your account'

export const CONFIRM_LINK_BAD_TITLE = 'This link no longer works'

export const CONFIRM_LINK_BAD_LINE = 'Get a new one and finish in a moment.'

export const CONFIRM_SEND_NEW_LINK = 'Send me a new link'

export const CONFIRM_SIGN_IN_LINK = 'Sign in'

export const CONFIRM_GENERIC_FAIL = 'Could not confirm. Try sending a new link.'

export const SIGNUP_ALREADY_HAVE_ACCOUNT =
  'This email already has an account. Sign in to continue.'

export const PENDING_SIGNUP_EMAIL_KEY = 'margo_pending_signup_email'