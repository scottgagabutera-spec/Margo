import {
  FEED_CHROME_SCROLL_DELTA_MIN,
  resolveFeedChromeMode,
} from '@/lib/feed-chrome-scroll'

export type DiscoverChromeMode = 'full' | 'hidden'

export { FEED_CHROME_SCROLL_DELTA_MIN }

/** Same thresholds/timing as Feed — unified chrome block (no tabs split). */
export function resolveDiscoverChromeMode(
  scrollTopPx: number,
  deltaY: number,
  prevMode: DiscoverChromeMode | 'full',
): DiscoverChromeMode {
  const mode = resolveFeedChromeMode(scrollTopPx, deltaY, prevMode)
  return mode === 'shorts' ? 'full' : mode
}