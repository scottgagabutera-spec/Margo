'use client'

import { useLayoutEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useMargoMobileViewport } from '@/components/stories/stories-dock'
import { isDiscoverScrollChromePath } from '@/lib/discover-chrome-tokens'
import { resolveMobilePrimaryChromeSurface } from '@/lib/mobile-primary-chrome-surface'

const ATTR = 'data-margo-mobile-chrome-surface'
const DISCOVER_SCROLL_ATTR = 'data-margo-discover-scroll-chrome'

function syncMobileChromeSurfaceAttrs(pathname: string | null, mobile: boolean | null): void {
  const root = document.documentElement
  if (mobile !== true) {
    root.removeAttribute(ATTR)
    root.removeAttribute(DISCOVER_SCROLL_ATTR)
    return
  }
  const surface = resolveMobilePrimaryChromeSurface(pathname)
  if (surface) root.setAttribute(ATTR, surface)
  else root.removeAttribute(ATTR)
  if (isDiscoverScrollChromePath(pathname)) root.setAttribute(DISCOVER_SCROLL_ATTR, '1')
  else root.removeAttribute(DISCOVER_SCROLL_ATTR)
}

/** Publishes mobile primary chrome surface on `documentElement` for fixed CSS layout. */
export function MargoMobileChromeSurface() {
  const pathname = usePathname()
  const mobile = useMargoMobileViewport()

  useLayoutEffect(() => {
    syncMobileChromeSurfaceAttrs(pathname, mobile)
  }, [mobile, pathname])

  return null
}