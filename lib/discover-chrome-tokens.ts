/** Fixed Discover mobile chrome — no measured layout. */

import { MOBILE_LOGO_ROW_H_PX } from '@/lib/mobile-chrome-tokens'

export const DISCOVER_MOBILE_NAV_ROW_H_PX = MOBILE_LOGO_ROW_H_PX
export const DISCOVER_MOBILE_CHIP_ROW_H_PX = 44
export const DISCOVER_VM_CHIP_GAP_PX = 12
export const DISCOVER_BELOW_CHROME_GAP_PX = 12

export function isDiscoverScrollChromePath(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  const p = pathname.split('?')[0]
  return p === '/discover' || p.startsWith('/discover/') || p === '/artists'
}