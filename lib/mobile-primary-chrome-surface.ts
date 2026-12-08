/** Mobile primary chrome — Feed only (#456). */

import {
  MOBILE_CHROME_BELOW_PX,
  MOBILE_CHROME_GAP_PX,
  MOBILE_FEED_SECONDARY_H_PX,
  MOBILE_LOGO_ROW_H_PX,
  mobileFeedChromeHidePx,
  mobileFeedChromePadPx,
} from '@/lib/mobile-chrome-tokens'

export type MobilePrimaryChromeSurface = 'feed'

export const MOBILE_LOGO_BAR_H_PX = MOBILE_LOGO_ROW_H_PX
export const MOBILE_SECONDARY_CHROME_H_PX = MOBILE_FEED_SECONDARY_H_PX
export { MOBILE_CHROME_GAP_PX, MOBILE_CHROME_BELOW_PX as MOBILE_CHROME_BELOW_GAP_PX }
export const MOBILE_CHROME_HIDE_Y_PX = mobileFeedChromeHidePx()

export { mobileFeedChromePadPx }

export function resolveMobilePrimaryChromeSurface(
  pathname: string | null | undefined,
): MobilePrimaryChromeSurface | null {
  if (!pathname) return null
  const p = pathname.split('?')[0]
  if (p === '/feed') return 'feed'
  return null
}