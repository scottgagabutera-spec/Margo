/** HttpOnly hint set by GET /api/auth/me — avoids per-navigation service-role is_admin lookups in proxy. */
export const OPERATOR_SESSION_COOKIE = 'margo_operator'

const COOKIE_RE = /^([0-9a-f-]{36}):(0|1)$/i

/** Serialize operator hint bound to the authenticated user id (not authorization — proxy perf only). */
export function formatOperatorSessionCookie(userId: string, isOperator: boolean): string {
  return `${userId}:${isOperator ? '1' : '0'}`
}

/**
 * Parse cookie when it matches the current session user.
 * Returns null when missing, malformed, forged user id, or wrong user (forces DB fallback elsewhere).
 */
export function parseOperatorSessionHint(
  value: string | undefined | null,
  userId: string,
): boolean | null {
  if (!value || !userId) return null
  const m = value.trim().match(COOKIE_RE)
  if (!m) return null
  if (m[1]!.toLowerCase() !== userId.toLowerCase()) return null
  return m[2] === '1'
}