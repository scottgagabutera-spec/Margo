export type FeedChromeMode = 'full' | 'hidden' | 'shorts'

export const FEED_CHROME_SCROLL_DELTA_MIN = 10
const SCROLL_DELTA_MIN = FEED_CHROME_SCROLL_DELTA_MIN
export const FEED_CHROME_HIDE_AFTER_TOP_PX = 90
export const FEED_CHROME_TOP_SNAP_PX = 12

const HIDE_AFTER_TOP = FEED_CHROME_HIDE_AFTER_TOP_PX
const TOP_SNAP_PX = FEED_CHROME_TOP_SNAP_PX

/** Initial chrome mode from scroll position only (restore); does not use scroll delta. */
export function resolveFeedChromeModeFromScrollTop(scrollTopPx: number): FeedChromeMode {
  if (scrollTopPx < TOP_SNAP_PX) return 'full'
  if (scrollTopPx > HIDE_AFTER_TOP) return 'hidden'
  return 'full'
}

/** Mobile feed sector scroll → which top chrome slices stay visible. */
export function resolveFeedChromeMode(
  scrollTopPx: number,
  deltaY: number,
  prevMode: FeedChromeMode | 'full',
): FeedChromeMode {
  if (scrollTopPx < TOP_SNAP_PX) return 'full'
  if (Math.abs(deltaY) < SCROLL_DELTA_MIN) return prevMode
  if (deltaY > 0 && scrollTopPx > HIDE_AFTER_TOP) return 'hidden'
  if (deltaY < 0) {
    if (scrollTopPx < TOP_SNAP_PX) return 'full'
    if (prevMode === 'hidden') return 'full'
    return prevMode
  }
  return prevMode
}