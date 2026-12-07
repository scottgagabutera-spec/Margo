/** Mobile primary chrome — Feed only (#456). */

export type MobilePrimaryChromeSurface = 'feed'

export const MOBILE_LOGO_BAR_H_PX = 44
export const MOBILE_SECONDARY_CHROME_H_PX = 44
export const MOBILE_CHROME_GAP_PX = 2
export const MOBILE_CHROME_BELOW_GAP_PX = 12
export const MOBILE_CHROME_HIDE_Y_PX = 90

export function resolveMobilePrimaryChromeSurface(
  pathname: string | null | undefined,
): MobilePrimaryChromeSurface | null {
  if (!pathname) return null
  const p = pathname.split('?')[0]
  if (p === '/feed') return 'feed'
  return null
}