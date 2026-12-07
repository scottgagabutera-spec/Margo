'use client'

import { useEffect, useState } from 'react'

const DEFAULT_DELAY_MS = 200

/**
 * Returns true only after `active` stays true for `delayMs` (avoids flash on fast loads).
 */
export function useDeferredSkeleton(active: boolean, delayMs: number = DEFAULT_DELAY_MS): boolean {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!active) {
      setShow(false)
      return
    }
    if (delayMs <= 0) {
      setShow(true)
      return
    }
    const t = window.setTimeout(() => setShow(true), delayMs)
    return () => window.clearTimeout(t)
  }, [active, delayMs])

  return show
}