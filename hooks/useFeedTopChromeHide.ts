'use client'

import { useEffect, useRef } from 'react'
import {
  resolveFeedChromeMode,
  type FeedChromeMode,
} from '@/lib/feed-chrome-scroll'

const CHROME_ATTR = 'data-margo-feed-chrome'

function applyFeedChromeMode(mode: FeedChromeMode) {
  if (typeof document === 'undefined') return
  if (mode === 'full') {
    document.documentElement.removeAttribute(CHROME_ATTR)
    return
  }
  document.documentElement.setAttribute(CHROME_ATTR, mode)
}

export function useFeedTopChromeHide(
  scroller: HTMLElement | null,
  enabled: boolean,
) {
  const lastY = useRef(0)
  const modeRef = useRef<FeedChromeMode>('full')

  useEffect(() => {
    if (!enabled || !scroller) return

    const onScroll = () => {
      const y = scroller.scrollTop
      const d = y - lastY.current
      const next = resolveFeedChromeMode(y, d, modeRef.current)
      if (next !== modeRef.current) {
        modeRef.current = next
        applyFeedChromeMode(next)
      }
      lastY.current = y
    }

    lastY.current = scroller.scrollTop
    modeRef.current = 'full'
    applyFeedChromeMode('full')
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      modeRef.current = 'full'
      applyFeedChromeMode('full')
    }
  }, [scroller, enabled])

  useEffect(() => {
    if (!enabled) applyFeedChromeMode('full')
  }, [enabled])
}

export function resetFeedTopChromeHide(): void {
  applyFeedChromeMode('full')
}