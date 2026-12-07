'use client'

import { useEffect, useState } from 'react'

export const DEFAULT_SKELETON_DELAY_MS = 300

/**
 * Skeleton shows only after `active` for delayMs; once visible, stays until `active` clears.
 * Caller must set active false when content is already on screen (never overlay content).
 */
export function useDeferredSkeleton(
  active: boolean,
  delayMs: number = DEFAULT_SKELETON_DELAY_MS,
): boolean {
  const [pastDelay, setPastDelay] = useState(false)
  const [latched, setLatched] = useState(false)

  useEffect(() => {
    if (!active) {
      setPastDelay(false)
      setLatched(false)
      return
    }
    if (delayMs <= 0) {
      setPastDelay(true)
      return
    }
    const t = window.setTimeout(() => setPastDelay(true), delayMs)
    return () => window.clearTimeout(t)
  }, [active, delayMs])

  useEffect(() => {
    if (pastDelay && active) setLatched(true)
  }, [pastDelay, active])

  return latched
}