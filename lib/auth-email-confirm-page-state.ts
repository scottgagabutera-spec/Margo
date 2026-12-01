import type { EmailOtpType } from '@supabase/supabase-js'
import {
  classifyRecoveryUrlError,
  type RecoveryUrlErrorKind,
} from './auth-recovery-errors.ts'
import { mergeAuthCallbackParams } from './auth-recovery-url.ts'

export type EmailConfirmPageState =
  | { kind: 'url_error'; errorKind: RecoveryUrlErrorKind }
  | { kind: 'ready'; tokenHash: string | null; pkceCode: string | null; otpType: EmailOtpType }
  | { kind: 'invalid_link' }

export function resolveEmailConfirmPageState(
  search: string,
  hash: string,
): EmailConfirmPageState {
  const params = mergeAuthCallbackParams(search, hash)
  if (params.error || params.error_code || params.error_description) {
    const errorKind = classifyRecoveryUrlError(
      params.error,
      params.error_code,
      params.error_description,
    )
    return { kind: 'url_error', errorKind }
  }

  const tokenHash = params.token_hash
  const merged = { ...parseQueryRecord(search), ...parseQueryRecord(hash) }
  const pkceCode = merged.code ?? null
  if (tokenHash || pkceCode) {
    const rawType = params.type
    const otpType: EmailOtpType =
      rawType === 'signup' || rawType === 'email' || rawType === 'magiclink'
        ? (rawType as EmailOtpType)
        : 'signup'
    return { kind: 'ready', tokenHash, pkceCode, otpType }
  }

  return { kind: 'invalid_link' }
}

function parseQueryRecord(input: string): Record<string, string> {
  if (!input) return {}
  const trimmed = input.startsWith('?') || input.startsWith('#') ? input.slice(1) : input
  if (!trimmed) return {}
  const out: Record<string, string> = {}
  new URLSearchParams(trimmed).forEach((value, key) => {
    out[key] = value
  })
  return out
}