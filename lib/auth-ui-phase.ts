/** Auth chrome: never show signed-out CTAs while session is still resolving. */
export type AuthUiPhase = 'unknown' | 'signed-out' | 'signed-in'

export function resolveAuthUiPhase(
  authLoading: boolean,
  user: { isAnonymous?: boolean } | null | undefined,
): AuthUiPhase {
  if (authLoading) return 'unknown'
  if (!user || user.isAnonymous) return 'signed-out'
  return 'signed-in'
}