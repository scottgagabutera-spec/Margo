import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import type { FeedContentTab } from '@/lib/feed-content-tab'
import { alignFeedPrimaryFrozenScroll } from '@/components/primary-tab-shell'
import { pinFeedStackFromFeed } from '@/lib/feed-stack-pin'
import {
  buildFeedResumeHref,
  persistFeedReturnBeforeLeave,
  readFeedReturnSnapshot,
} from '@/lib/margo-feed-return'
import { stashMemoryForDetail } from '@/lib/memory/detail-stash'
import type { MemoryPublic } from '@/lib/memory/types'

/** Save feed tab and scroll, then open a route. Use for every feed block exit. */
export function leaveFeedTo(
  router: AppRouterInstance,
  href: string,
  tab?: FeedContentTab,
) {
  if (typeof window !== 'undefined') {
    persistFeedReturnBeforeLeave(tab)
  const scroller = document.querySelector('[data-margo-primary-tab="feed"]')
  const y = scroller instanceof HTMLElement ? scroller.scrollTop : 0
  alignFeedPrimaryFrozenScroll(y)
    pinFeedStackFromFeed()
    const snap = readFeedReturnSnapshot()
    if (snap) {
      try {
        sessionStorage.setItem('margo-feed-return-pending', '1')
      } catch {
        /* */
      }
    }
  }
  router.push(href, { scroll: false })
}

export function leaveFeedToMemory(
  router: AppRouterInstance,
  memory: MemoryPublic,
  tab?: FeedContentTab,
) {
  stashMemoryForDetail(memory)
  leaveFeedTo(router, `/memory/${memory.id}`, tab)
}

export function feedReturnFallbackHref(): string {
  const snap = readFeedReturnSnapshot()
  if (snap?.href && snap.href.startsWith('/feed')) return snap.href
  return buildFeedResumeHref(snap ?? undefined)
}