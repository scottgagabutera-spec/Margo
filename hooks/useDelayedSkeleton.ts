'use client'

import { useEffect, useState } from 'react'

/** Avoid skeleton flash on fast loads — only show after `delayMs` of continuous loading. */
export function useDelayedSkeleton(loading: boolean, delayMs = 150): boolean {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!loading) {
      setShow(false)
      return
    }
    const t = window.setTimeout(() => setShow(true), delayMs)
    return () => window.clearTimeout(t)
  }, [loading, delayMs])

  return loading && show
}