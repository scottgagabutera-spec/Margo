'use client'

import { useEffect, useRef } from 'react'
import type { FeedContentTab } from '@/lib/feed-content-tab'
import {
  resolveFeedChromeMode,
  resolveFeedChromeModeFromScrollTop,
  type FeedChromeMode,
} from '@/lib/feed-chrome-scroll'
import {
  feedTopChromeScrollListenerTarget,
  readFeedSectorScrollTop,
} from '@/lib/feed-subtab-scroll'

const CHROME_ATTR = 'data-margo-feed-chrome'
const FEED_TAB_ATTR = 'data-margo-feed-content-tab'

export function applyFeedChromeMode(mode: FeedChromeMode | 'full') {
  if (typeof document === 'undefined') return
  if (mode === 'full') {
    document.documentElement.removeAttribute(CHROME_ATTR)
    return
  }
  document.documentElement.setAttribute(CHROME_ATTR, mode)
}

export function useFeedTopChromeHide(
  activeTab: FeedContentTab | null,
  enabled: boolean,
) {
  const lastY = useRef(0)
  const modeRef = useRef<FeedChromeMode | 'full'>('full')

  useEffect(() => {
    const root = document.documentElement
    if (!enabled || !activeTab) {
      applyFeedChromeMode('full')
      root.removeAttribute(FEED_TAB_ATTR)
      return
    }

    root.setAttribute(FEED_TAB_ATTR, activeTab)

    if (activeTab === 'shorts') {
      modeRef.current = 'shorts'
      applyFeedChromeMode('shorts')
      return () => {
        modeRef.current = 'full'
        applyFeedChromeMode('full')
        root.removeAttribute(FEED_TAB_ATTR)
      }
    }

    let scroller: HTMLElement | null = null
    let raf = 0

    const attach = () => {
      scroller = feedTopChromeScrollListenerTarget(activeTab)
      if (!scroller) return false
      lastY.current = readFeedSectorScrollTop(activeTab)
      const initial = resolveFeedChromeModeFromScrollTop(lastY.current)
      modeRef.current = initial
      applyFeedChromeMode(initial)
      scroller.addEventListener('scroll', onScroll, { passive: true })
      return true
    }

    const onScroll = () => {
      if (!scroller) return
      const y = readFeedSectorScrollTop(activeTab)
      const d = y - lastY.current
      const next = resolveFeedChromeMode(y, d, modeRef.current === 'full' ? 'full' : modeRef.current)
      if (next !== modeRef.current) {
        modeRef.current = next
        applyFeedChromeMode(next)
      }
      lastY.current = y
    }

    const cleanup = () => {
      if (raf) cancelAnimationFrame(raf)
      if (scroller) scroller.removeEventListener('scroll', onScroll)
      scroller = null
      modeRef.current = 'full'
      applyFeedChromeMode('full')
      root.removeAttribute(FEED_TAB_ATTR)
    }

    if (!attach()) {
      raf = requestAnimationFrame(() => {
        raf = 0
        if (!attach()) cleanup()
      })
    }

    return cleanup
  }, [activeTab, enabled])

  useEffect(() => {
    if (!enabled) applyFeedChromeMode('full')
  }, [enabled])
}

export function resetFeedTopChromeHide(): void {
  applyFeedChromeMode('full')
}

/** Reconcile chrome visibility after programmatic scroll restore (no new scroll listener). */
export function syncFeedTopChromeFromScroll(tab: FeedContentTab | null): void {
  if (typeof document === 'undefined' || !tab) return
  if (tab === 'shorts') {
    applyFeedChromeMode('shorts')
    return
  }
  const y = readFeedSectorScrollTop(tab)
  applyFeedChromeMode(resolveFeedChromeModeFromScrollTop(y))
}