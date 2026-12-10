'use client'

import { useEffect, type RefObject } from 'react'

const NEAR_BOTTOM_PX = 120
const HEIGHT_EPSILON_PX = 1

function readViewportHeight(): number {
  if (typeof window === 'undefined') return 0
  const vv = window.visualViewport
  if (vv) return vv.height
  return window.innerHeight
}

function resetDocumentScrollIfNeeded() {
  if (typeof window === 'undefined') return
  if (window.scrollY === 0 && document.documentElement.scrollTop === 0 && document.body.scrollTop === 0) {
    return
  }
  window.scrollTo(0, 0)
}

export type MessageThreadViewportScrollRefs = {
  scrollRef: RefObject<HTMLDivElement | null>
  isNearBottomRef: RefObject<boolean>
  /** When true, keep `mid` target in view across viewport resizes. */
  midPriorityRef: RefObject<boolean>
  focusMessageId: string | null
  /** Set true during programmatic list scroll adjustments. */
  programmaticScrollRef: RefObject<boolean>
}

export type UseMessageThreadViewportOptions = {
  enabled: boolean
  shellRef: RefObject<HTMLElement | null>
  scroll: MessageThreadViewportScrollRefs
}

type ScrollSnapshot = {
  nearBottom: boolean
  distFromBottom: number
}

function syncListScroll(scroll: MessageThreadViewportScrollRefs, before?: ScrollSnapshot) {
  const el = scroll.scrollRef.current
  if (!el) return

  const { focusMessageId, midPriorityRef, isNearBottomRef, programmaticScrollRef } = scroll

  programmaticScrollRef.current = true
  try {
    if (focusMessageId && midPriorityRef.current) {
      const target = el.querySelector(
        `[data-message-id="${CSS.escape(focusMessageId)}"]`,
      )
      if (target instanceof HTMLElement) {
        target.scrollIntoView({ block: 'center', behavior: 'auto' })
        return
      }
    }

    const nearBottom = before?.nearBottom ?? isNearBottomRef.current
    if (nearBottom) {
      el.scrollTop = el.scrollHeight
      return
    }

    const distFromBottom =
      before && !before.nearBottom
        ? before.distFromBottom
        : el.scrollHeight - el.scrollTop - el.clientHeight
    el.scrollTop = Math.max(0, el.scrollHeight - el.clientHeight - distFromBottom)
  } finally {
    requestAnimationFrame(() => {
      programmaticScrollRef.current = false
    })
  }
}

/**
 * Route-scoped visual viewport owner for DM threads: shell height tracks vv.height;
 * list scroll is adjusted in the same frame (no smooth scroll).
 */
export function useMessageThreadViewport({
  enabled,
  shellRef,
  scroll,
}: UseMessageThreadViewportOptions) {
  useEffect(() => {
    if (!enabled) return
    const shell = shellRef.current
    if (!shell) return

    let raf = 0
    let lastHeightPx = -1
    let settledTimer: ReturnType<typeof setTimeout> | null = null

    const applyHeight = (heightPx: number) => {
      if (Math.abs(heightPx - lastHeightPx) < HEIGHT_EPSILON_PX) return

      const listEl = scroll.scrollRef.current
      let before: ScrollSnapshot | undefined
      if (listEl && !(scroll.focusMessageId && scroll.midPriorityRef.current)) {
        before = {
          nearBottom: scroll.isNearBottomRef.current,
          distFromBottom: listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight,
        }
      }

      lastHeightPx = heightPx
      shell.style.setProperty('--margo-thread-vv-height', `${heightPx}px`)
      void shell.offsetHeight
      syncListScroll(scroll, before)
    }

    const scheduleFrame = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const heightPx = Math.round(readViewportHeight())
        applyHeight(heightPx)
      })
    }

    const scheduleSettledScrollReset = () => {
      if (settledTimer != null) clearTimeout(settledTimer)
      settledTimer = setTimeout(() => {
        settledTimer = null
        resetDocumentScrollIfNeeded()
        scheduleFrame()
      }, 120)
    }

    const onResize = () => {
      scheduleFrame()
      scheduleSettledScrollReset()
    }

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target
      if (!(target instanceof HTMLElement)) return
      if (!target.closest('.margo-message-compose')) return
      resetDocumentScrollIfNeeded()
      scheduleFrame()
    }

    if (window.visualViewport) {
      applyHeight(Math.round(readViewportHeight()))
    } else {
      shell.style.setProperty('--margo-thread-vv-height', '100dvh')
    }

    const vv = window.visualViewport
    vv?.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    document.addEventListener('focusin', onFocusIn)

    return () => {
      if (raf) cancelAnimationFrame(raf)
      if (settledTimer != null) clearTimeout(settledTimer)
      vv?.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
      document.removeEventListener('focusin', onFocusIn)
      shell.style.removeProperty('--margo-thread-vv-height')
      lastHeightPx = -1
    }
  }, [enabled, shellRef, scroll])
}