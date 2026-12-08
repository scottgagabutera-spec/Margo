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

/** Dim logo-row backing — page bg at this opacity (no backdrop-filter). */
export const MOBILE_LOGO_ROW_BACKING_BG_MIX_PERCENT = 88
/** Soft fade height at the bottom edge of the logo row (not over the sub-tab pill). */
export const MOBILE_LOGO_ROW_BACKING_FADE_PX = 12

/** Lyrics portrait avatar overlaps above the card top — keep below chrome at scrollTop 0. */
export const MOBILE_FEED_PORTRAIT_BLEED_PX = 14
export const MOBILE_FEED_FIRST_PORTRAIT_MARGIN_TOP_PX =
  MOBILE_CHROME_BELOW_PX + MOBILE_FEED_PORTRAIT_BLEED_PX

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