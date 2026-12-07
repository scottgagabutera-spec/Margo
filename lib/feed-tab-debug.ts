export const FEED_TAB_DEBUG_STORAGE_KEY = 'margo-feed-tab-debug'

export type FeedTabDebugEvent = {
  type: string
  at: number
}

export type FeedTabDebugSnapshot = {
  wasDiscarded: boolean | null
  navigationType: string | null
  recentEvents: FeedTabDebugEvent[]
  firstTouchAt: number | null
  feedListLength: number
  ownMemoryCount: number | null
  loading: boolean
  listReady: boolean
  lyricsMixReady: boolean
  snapshotPostCount: number
  listMounted: boolean
}

export function isFeedTabDebugEnabled(search: string): boolean {
  if (typeof window !== 'undefined') {
    try {
      if (localStorage.getItem(FEED_TAB_DEBUG_STORAGE_KEY) === '1') return true
    } catch {
      /* */
    }
  }
  return new URLSearchParams(search).get('debug') === '1'
}

export function readNavigationType(): string | null {
  if (typeof performance === 'undefined') return null
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  return nav?.type ?? null
}

export function readWasDiscarded(): boolean | null {
  if (typeof document === 'undefined') return null
  const d = document as Document & { wasDiscarded?: boolean }
  return typeof d.wasDiscarded === 'boolean' ? d.wasDiscarded : null
}

export function pushDebugEvent(events: FeedTabDebugEvent[], type: string, max = 12): FeedTabDebugEvent[] {
  const next = [...events, { type, at: Date.now() }]
  return next.length > max ? next.slice(next.length - max) : next
}