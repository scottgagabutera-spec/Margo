import type { FeedContentTab } from '@/lib/feed-content-tab'

/** Data-driven feed sub-tabs — add entries here (e.g. News) without restructuring the bar. */
export const FEED_CONTENT_TAB_DEFS: ReadonlyArray<{
  id: FeedContentTab
  label: string
}> = [
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'memories', label: 'Memories' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'echoes', label: 'Echoes' },
]