/** Fixed mobile primary chrome tokens (#456) — layout uses these only, never measured DOM. */

export const MOBILE_LOGO_ROW_H_PX = 48
/** Padding inside the logo row above the mark (below safe-area). */
export const MOBILE_LOGO_ABOVE_MARK_PX = 8
export const MOBILE_LOGO_MARK_PX = 28
export const MOBILE_WORDMARK_PX = 15
export const MOBILE_WORDMARK_TRACKING_PX = 2
export const MOBILE_CHROME_GUTTER_PX = 16

export const MOBILE_FEED_SECONDARY_H_PX = 36
export const MOBILE_CHROME_GAP_PX = 1
export const MOBILE_CHROME_BELOW_PX = 12

/** Tab bar layout height above home-indicator safe area (matches `--margo-tabbar-h` fallback). */
export const MOBILE_TAB_BAR_LAYOUT_H_PX = 80

export const FEED_CHROME_HIDE_AFTER_SCROLL_PX = 90
export const FEED_CHROME_TOP_SNAP_PX = 12

/** Content pad below fixed chrome on Feed mobile: safe + logo + gap + secondary + below. */
export function mobileFeedChromePadPx(safeTopPx = 0): number {
  return (
    safeTopPx +
    MOBILE_LOGO_ROW_H_PX +
    MOBILE_CHROME_GAP_PX +
    MOBILE_FEED_SECONDARY_H_PX +
    MOBILE_CHROME_BELOW_PX
  )
}

export function mobileFeedChromeHidePx(): number {
  return MOBILE_LOGO_ROW_H_PX + MOBILE_CHROME_GAP_PX + MOBILE_FEED_SECONDARY_H_PX
}