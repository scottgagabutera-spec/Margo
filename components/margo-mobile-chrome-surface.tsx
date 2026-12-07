'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useMargoMobileViewport } from '@/components/stories/stories-dock'
import { resolveMobilePrimaryChromeSurface } from '@/lib/mobile-primary-chrome-surface'

const ATTR = 'data-margo-mobile-chrome-surface'

/** Publishes mobile primary chrome surface on `documentElement` for fixed CSS layout. */
export function MargoMobileChromeSurface() {
  const pathname = usePathname()
  const mobile = useMargoMobileViewport()

  useEffect(() => {
    const root = document.documentElement
    if (mobile !== true) {
      root.removeAttribute(ATTR)
      return
    }
    const surface = resolveMobilePrimaryChromeSurface(pathname)
    if (surface) root.setAttribute(ATTR, surface)
    else root.removeAttribute(ATTR)
  }, [mobile, pathname])

  return null
}