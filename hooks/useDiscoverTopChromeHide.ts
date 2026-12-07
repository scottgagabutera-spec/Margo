'use client'

import { useEffect, useRef } from 'react'
import { getPrimaryTabPaneEl } from '@/components/primary-tab-shell'
import { resolveFeedChromeMode, type FeedChromeMode } from '@/lib/feed-chrome-scroll'

const CHROME_ATTR = 'data-margo-discover-chrome'

function applyDiscoverChromeMode(mode: FeedChromeMode | 'full') {
  if (typeof document === 'undefined') return
  if (mode === 'full') {
    document.documentElement.removeAttribute(CHROME_ATTR)
    return
  }
  document.documentElement.setAttribute(CHROME_ATTR, mode)
}

export function useDiscoverTopChromeHide(enabled: boolean) {
  const lastY = useRef(0)
  const modeRef = useRef<FeedChromeMode | 'full'>('full')

  useEffect(() => {
    if (!enabled) {
      applyDiscoverChromeMode('full')
      return
    }

    let scroller: HTMLElement | null = null
    let raf = 0

    const onScroll = () => {
      if (!scroller) return
      const y = scroller.scrollTop
      const d = y - lastY.current
      const prev = modeRef.current === 'full' ? 'full' : modeRef.current
      const next = resolveFeedChromeMode(y, d, prev)
      if (next !== modeRef.current) {
        modeRef.current = next
        applyDiscoverChromeMode(next)
      }
      lastY.current = y
    }

    const cleanup = () => {
      if (raf) cancelAnimationFrame(raf)
      if (scroller) scroller.removeEventListener('scroll', onScroll)
      scroller = null
      modeRef.current = 'full'
      applyDiscoverChromeMode('full')
    }

    const attach = () => {
      scroller = getPrimaryTabPaneEl('discover')
      if (!scroller) return false
      lastY.current = scroller.scrollTop
      modeRef.current = 'full'
      applyDiscoverChromeMode('full')
      scroller.addEventListener('scroll', onScroll, { passive: true })
      return true
    }

    if (!attach()) {
      raf = requestAnimationFrame(() => {
        raf = 0
        if (!attach()) cleanup()
      })
    }

    return cleanup
  }, [enabled])

  useEffect(() => {
    if (!enabled) applyDiscoverChromeMode('full')
  }, [enabled])
}