/** HttpOnly hint set by GET /api/auth/me — avoids per-navigation service-role is_admin lookups in proxy. */
export const OPERATOR_SESSION_COOKIE = 'margo_operator'

export type OperatorSessionHint = '0' | '1'

export function parseOperatorSessionHint(value: string | undefined | null): boolean | null {
  if (value === '1') return true
  if (value === '0') return false
  return null
}