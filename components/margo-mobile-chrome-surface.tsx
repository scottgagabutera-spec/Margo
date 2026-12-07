'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useMargoMobileViewport } from '@/components/stories/stories-dock'
import { isDiscoverMobileLayoutPath } from '@/lib/discover-mobile-layout'
import { resolveMobilePrimaryChromeSurface } from '@/lib/mobile-primary-chrome-surface'

const ATTR = 'data-margo-mobile-chrome-surface'
const DISCOVER_LAYOUT_ATTR = 'data-margo-discover-mobile-layout'

/** Publishes mobile primary chrome surface on `documentElement` for fixed CSS layout. */
export function MargoMobileChromeSurface() {
  const pathname = usePathname()
  const mobile = useMargoMobileViewport()

  useEffect(() => {
    const root = document.documentElement
    if (mobile !== true) {
      root.removeAttribute(ATTR)
      root.removeAttribute(DISCOVER_LAYOUT_ATTR)
      return
    }
    const surface = resolveMobilePrimaryChromeSurface(pathname)
    if (surface) root.setAttribute(ATTR, surface)
    else root.removeAttribute(ATTR)
    if (isDiscoverMobileLayoutPath(pathname)) root.setAttribute(DISCOVER_LAYOUT_ATTR, '1')
    else root.removeAttribute(DISCOVER_LAYOUT_ATTR)
  }, [mobile, pathname])

  return null
}