import type { EmailOtpType } from '@supabase/supabase-js'
import { mergeAuthCallbackParams } from '@/lib/auth-recovery-url'

export function parseEmailConfirmCallback(
  search: string,
  hash: string,
): { tokenHash: string | null; otpType: EmailOtpType | null } {
  const params = mergeAuthCallbackParams(search, hash)
  const tokenHash = params.token_hash
  const rawType = params.type
  if (!tokenHash) return { tokenHash: null, otpType: null }
  if (rawType === 'signup' || rawType === 'email' || rawType === 'magiclink') {
    return { tokenHash, otpType: rawType as EmailOtpType }
  }
  return { tokenHash, otpType: 'signup' }
}