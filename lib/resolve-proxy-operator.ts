import type { NextRequest } from 'next/server'
import { profileIsAdminByUserId } from '@/lib/admin-profile-check'
import {
  OPERATOR_SESSION_COOKIE,
  parseOperatorSessionHint,
} from '@/lib/operator-session-cookie'

/** Operator gate for proxy — cookie hint from /api/auth/me, else one service-role read. */
export async function resolveProxyOperator(
  request: NextRequest,
  userId: string,
): Promise<boolean> {
  const hinted = parseOperatorSessionHint(
    request.cookies.get(OPERATOR_SESSION_COOKIE)?.value,
    userId,
  )
  if (hinted !== null) return hinted
  return profileIsAdminByUserId(userId)
}