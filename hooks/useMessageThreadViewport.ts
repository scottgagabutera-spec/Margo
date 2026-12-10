'use client'

import { useEffect, type RefObject } from 'react'
import { attachSettledVisualViewportListener } from '@/lib/settled-visual-viewport'
import {
  readComposeViewportMetrics,
  scheduleComposeViewportBurst,
} from '@/lib/compose-viewport-metrics'

function resetDocumentScroll() {
  window.scrollTo(0, 0)
  document.documentElement.scrollTop = 0
  document.body.scrollTop = 0
}

/**
 * Route-scoped visual viewport sync for DM threads — pins shell height to vv.height
 * so the keyboard shrinks the conversation frame instead of scrolling the page.
 */
export function useMessageThreadViewport(
  shellRef: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled) return
    const el = shellRef.current
    if (!el) return

    const sync = () => {
      const m = readComposeViewportMetrics()
      el.style.setProperty('--margo-thread-vv-height', `${Math.round(m.height)}px`)
      el.style.setProperty('--margo-thread-vv-offset-top', `${Math.round(m.offsetTop)}px`)
      resetDocumentScroll()
    }

    let burstCancel: (() => void) | null = null
    const scheduleBurst = () => {
      burstCancel?.()
      burstCancel = scheduleComposeViewportBurst(sync)
    }

    sync()
    const detachSettled = attachSettledVisualViewportListener({ onSettled: sync })
    const vv = window.visualViewport
    vv?.addEventListener('resize', scheduleBurst)
    vv?.addEventListener('scroll', resetDocumentScroll)
    window.addEventListener('orientationchange', scheduleBurst)

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target
      if (!(target instanceof HTMLElement)) return
      if (!target.closest('.margo-message-compose')) return
      scheduleBurst()
      resetDocumentScroll()
    }
    document.addEventListener('focusin', onFocusIn)

    return () => {
      detachSettled()
      burstCancel?.()
      vv?.removeEventListener('resize', scheduleBurst)
      vv?.removeEventListener('scroll', resetDocumentScroll)
      window.removeEventListener('orientationchange', scheduleBurst)
      document.removeEventListener('focusin', onFocusIn)
      el.style.removeProperty('--margo-thread-vv-height')
      el.style.removeProperty('--margo-thread-vv-offset-top')
    }
  }, [enabled, shellRef])
}