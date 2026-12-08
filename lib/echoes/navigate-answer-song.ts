import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { alignFeedPrimaryFrozenScroll } from '@/components/primary-tab-shell'
import type { FeedContentTab } from '@/lib/feed-content-tab'
import { leaveFeedTo } from '@/lib/feed-exit-nav'
import { pinFeedStackFromFeed } from '@/lib/feed-stack-pin'
import { MARGO_NAV_START } from '@/lib/margo-nav-intent'
import { persistFeedReturnBeforeLeave } from '@/lib/margo-feed-return'
import type { EchoSongPayloadItem } from './types'

export function navigateEchoAnswerSong(
  router: AppRouterInstance,
  song: EchoSongPayloadItem,
  returnTab: FeedContentTab = 'lyrics',
) {
  try {
    window.dispatchEvent(new Event(MARGO_NAV_START))
  } catch {
    /* */
  }
  if (song.songId && !song.isLyricOnly) {
    leaveFeedTo(router, `/song/${song.songId}`, returnTab)
    return
  }
  const external = song.externalListenUrl?.trim()
  if (external && typeof window !== 'undefined') {
    persistFeedReturnBeforeLeave(returnTab)
    const scroller = document.querySelector('[data-margo-primary-tab="feed"]')
    const y = scroller instanceof HTMLElement ? scroller.scrollTop : 0
    alignFeedPrimaryFrozenScroll(y)
    pinFeedStackFromFeed()
    window.location.assign(external)
  }
}