import type { EmailOtpType } from '@supabase/supabase-js'
import { mergeAuthCallbackParams } from './auth-recovery-url.ts'

export function parseEmailConfirmCallback(
  search: string,
  hash: string,
): { tokenHash: string | null; pkceCode: string | null; otpType: EmailOtpType | null } {
  const params = mergeAuthCallbackParams(search, hash)
  const tokenHash = params.token_hash
  const pkceCode = readPkceCode(search, hash)
  const rawType = params.type
  if (!tokenHash && !pkceCode) return { tokenHash: null, pkceCode: null, otpType: null }
  if (rawType === 'signup' || rawType === 'email' || rawType === 'magiclink') {
    return { tokenHash, pkceCode, otpType: rawType as EmailOtpType }
  }
  return { tokenHash, pkceCode, otpType: 'signup' }
}

function readPkceCode(search: string, hash: string): string | null {
  const read = (input: string) => {
    if (!input) return null
    const trimmed = input.startsWith('?') || input.startsWith('#') ? input.slice(1) : input
    return new URLSearchParams(trimmed).get('code')
  }
  return read(hash) || read(search)
}