import { FEED_CHROME_SCROLL_DELTA_MIN } from '@/lib/feed-chrome-scroll'

export type DiscoverChromeMode = 'full' | 'tabs' | 'hidden'

const SCROLL_DELTA_MIN = FEED_CHROME_SCROLL_DELTA_MIN
const HIDE_AFTER_TOP = 90
const TOP_SNAP_PX = 12

/** Mobile Discover scroll chrome — main behavior (nav + chip row, tabs step). */
export function resolveDiscoverChromeMode(
  scrollTopPx: number,
  deltaY: number,
  prevMode: DiscoverChromeMode | 'full',
): DiscoverChromeMode {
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