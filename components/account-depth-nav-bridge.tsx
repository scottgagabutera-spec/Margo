'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { isAccountDepthNavHref } from '@/lib/hub-deep-nav'
import { dispatchHubDeepNav } from '@/lib/hub-deep-nav'
import { leavePrimaryTabSurface } from '@/components/primary-tab-shell'
import { signalNavStart } from '@/lib/margo-nav-intent'

function normalizePath(pathname: string | null | undefined): string {
  if (!pathname) return ''
  let path = pathname.split('?')[0]
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
  return path
}

function pathFromHref(href: string): string {
  const raw = href.split('#')[0]?.split('?')[0] ?? href
  if (raw.startsWith('http')) {
    try {
      return normalizePath(new URL(raw).pathname)
    } catch {
      return normalizePath(raw)
    }
  }
  return normalizePath(raw)
}

/**
 * One capture listener for Studio / Settings / Edit profile — drops keepalive
 * and paints the route skeleton on first tap (no per-link rewrites).
 */
export function AccountDepthNavBridge() {
  const pathname = usePathname()

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest('a[href]')
      if (!anchor || anchor.getAttribute('target') === '_blank') return
      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#')) return
      const dest = pathFromHref(href)
      if (!isAccountDepthNavHref(dest)) return
      const here = normalizePath(pathname)
      if (dest.toLowerCase() === here.toLowerCase()) return
      dispatchHubDeepNav(dest)
      leavePrimaryTabSurface()
      signalNavStart()
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [pathname])

  return null
}