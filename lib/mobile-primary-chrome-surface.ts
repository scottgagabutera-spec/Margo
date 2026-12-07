/** Mobile primary chrome surfaces — fixed layout tokens, no measurement. */

export type MobilePrimaryChromeSurface =
  | 'feed'
  | 'discover-chips'
  | 'discover-vm-chips'
  | 'discover-vm-plain'
  | 'primary-plain'

export const MOBILE_LOGO_BAR_H_PX = 44
export const MOBILE_SECONDARY_CHROME_H_PX = 44
export const MOBILE_CHROME_GAP_PX = 2
export const MOBILE_CHROME_BELOW_GAP_PX = 12
export const MOBILE_CHROME_HIDE_Y_PX = 90

const DISCOVER_VM_VIBES = new Set([
  '/discover/songs',
  '/discover/moments',
  '/discover/resonance',
])

export function resolveMobilePrimaryChromeSurface(
  pathname: string | null | undefined,
): MobilePrimaryChromeSurface | null {
  if (!pathname) return null
  const p = pathname.split('?')[0]
  if (p === '/feed') return 'feed'
  if (p === '/discover') return 'discover-chips'
  if (DISCOVER_VM_VIBES.has(p)) return 'discover-vm-chips'
  if (p === '/artists') return 'discover-vm-plain'
  if (p === '/compose') return 'primary-plain'
  if (p === '/you') return 'primary-plain'
  return null
}

export function mobileChromeHasSecondaryRow(
  surface: MobilePrimaryChromeSurface | null,
): boolean {
  if (!surface) return false
  return (
    surface === 'feed'
    || surface === 'discover-chips'
    || surface === 'discover-vm-chips'
  )
}