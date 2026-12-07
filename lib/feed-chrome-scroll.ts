export type FeedChromeMode = 'full' | 'tabs' | 'hidden' | 'shorts'

export const FEED_CHROME_SCROLL_DELTA_MIN = 10
const SCROLL_DELTA_MIN = FEED_CHROME_SCROLL_DELTA_MIN
const HIDE_AFTER_TOP = 90
const TOP_SNAP_PX = 12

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
    if (prevMode === 'hidden' || prevMode === 'tabs') return 'tabs'
    return prevMode
  }
  return prevMode
}