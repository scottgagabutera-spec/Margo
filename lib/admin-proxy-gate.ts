import { isAdminAppPath } from './admin-path.ts'

export type AdminProxyGateRedirect = '/signin' | '/feed'

export type AdminProxyGateResult =
  | { action: 'allow' }
  | { action: 'redirect'; destination: AdminProxyGateRedirect }

/**
 * Server proxy gate for document navigations to /admin.
 * Unsigned → consumer sign-in; signed non-operator → feed; operators pass through.
 */
export function resolveAdminAppProxyGate(
  pathname: string,
  hasSessionUser: boolean,
  isOperator: boolean,
): AdminProxyGateResult {
  if (!isAdminAppPath(pathname)) {
    return { action: 'allow' }
  }
  if (!hasSessionUser) {
    return { action: 'redirect', destination: '/signin' }
  }
  if (!isOperator) {
    return { action: 'redirect', destination: '/feed' }
  }
  return { action: 'allow' }
}