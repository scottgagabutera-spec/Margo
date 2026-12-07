'use client'

import { useEffect, useRef } from 'react'

const SCROLL_DELTA_MIN = 6
const HIDE_AFTER_TOP = 90

export function useFeedTopChromeHide(scroller: HTMLElement | null, enabled: boolean) {
  const lastY = useRef(0)
  const hiddenRef = useRef(false)

  useEffect(() => {
    if (!enabled || !scroller) return

    const showChrome = () => {
      if (!hiddenRef.current) return
      hiddenRef.current = false
      document.documentElement.removeAttribute('data-margo-feed-top-chrome-hidden')
    }

    const hideChrome = () => {
      if (hiddenRef.current) return
      hiddenRef.current = true
      document.documentElement.setAttribute('data-margo-feed-top-chrome-hidden', '1')
    }

    const onScroll = () => {
      const y = scroller.scrollTop
      const d = y - lastY.current
      if (Math.abs(d) > SCROLL_DELTA_MIN) {
        if (d > 0 && y > HIDE_AFTER_TOP) hideChrome()
        else if (d < 0) showChrome()
      }
      if (y < 12) showChrome()
      lastY.current = y
    }

    lastY.current = scroller.scrollTop
    showChrome()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      showChrome()
    }
  }, [scroller, enabled])

  useEffect(() => {
    if (!enabled) {
      document.documentElement.removeAttribute('data-margo-feed-top-chrome-hidden')
    }
  }, [enabled])
}

export function resetFeedTopChromeHide(): void {
  document.documentElement.removeAttribute('data-margo-feed-top-chrome-hidden')
}