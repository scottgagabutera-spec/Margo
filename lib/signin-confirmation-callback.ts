import { classifyRecoveryUrlError, recoveryUrlErrorMessage } from './auth-recovery-errors.ts'
import { mergeAuthCallbackParams } from './auth-recovery-url.ts'

export const SIGNIN_CONFIRM_SUCCESS_BANNER = 'Email confirmed. Sign in.'

export function signinConfirmationFromLocation(
  search: string,
  hash: string,
  queryConfirmed: boolean,
): { banner: string | null; error: string | null; showEmailForm: boolean } {
  const params = mergeAuthCallbackParams(search, hash)
  if (params.error || params.error_code || params.error_description) {
    const kind = classifyRecoveryUrlError(
      params.error,
      params.error_code,
      params.error_description,
    )
  return {
    banner: null,
    error: `${recoveryUrlErrorMessage(kind)} Sign in or resend a confirmation email below.`,
    showEmailForm: true,
  }
  }
  if (queryConfirmed) {
    return {
      banner: SIGNIN_CONFIRM_SUCCESS_BANNER,
      error: null,
      showEmailForm: true,
    }
  }
  return { banner: null, error: null, showEmailForm: false }
}