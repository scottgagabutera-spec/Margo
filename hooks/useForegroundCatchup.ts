'use client'

import { useEffect, useRef } from 'react'

const DEFAULT_MIN_HIDDEN_MS = 45_000

/**
 * Re-run a catch-up fetch when the tab becomes visible again.
 * Does not run on mount — callers load initially themselves.
 * Throttled: skips refresh when the tab was backgrounded briefly (avoids hub flash).
 * Skips refresh on bfcache restore (pageshow persisted).
 */
export function useForegroundCatchup(
  refresh: () => void,
  enabled: boolean,
  minHiddenMs: number = DEFAULT_MIN_HIDDEN_MS,
) {
  const refreshRef = useRef(refresh)
  refreshRef.current = refresh
  const hiddenAtRef = useRef<number | null>(null)

  useEffect(() => {
    if (!enabled) return

    const maybeRefresh = () => {
      if (document.visibilityState !== 'visible') return
      const hiddenAt = hiddenAtRef.current
      hiddenAtRef.current = null
      if (hiddenAt != null && Date.now() - hiddenAt < minHiddenMs) return
      refreshRef.current()
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now()
        return
      }
      maybeRefresh()
    }

    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) return
      maybeRefresh()
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [enabled, minHiddenMs])
}