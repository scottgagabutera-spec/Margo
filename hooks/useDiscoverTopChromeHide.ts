'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { getPrimaryTabPaneEl } from '@/components/primary-tab-shell'
import {
  resolveDiscoverChromeMode,
  type DiscoverChromeMode,
} from '@/lib/discover-chrome-scroll'
import { resolveFeedChromeModeFromScrollTop } from '@/lib/feed-chrome-scroll'

const CHROME_ATTR = 'data-margo-discover-chrome'

function applyDiscoverChromeMode(mode: DiscoverChromeMode | 'full') {
  if (typeof document === 'undefined') return
  if (mode === 'full') {
    document.documentElement.removeAttribute(CHROME_ATTR)
    return
  }
  document.documentElement.setAttribute(CHROME_ATTR, mode)
}

type DiscoverScrollTarget =
  | { kind: 'pane'; el: HTMLElement }
  | { kind: 'window' }

function resolveDiscoverScrollTarget(): DiscoverScrollTarget | null {
  if (typeof document === 'undefined') return null
  if (document.querySelector('.discover-vm-page')) return { kind: 'window' }
  const pane = getPrimaryTabPaneEl('discover')
  if (pane) return { kind: 'pane', el: pane }
  return { kind: 'window' }
}

function readDiscoverScrollY(target: DiscoverScrollTarget): number {
  if (target.kind === 'window') {
    return window.scrollY || document.documentElement.scrollTop || 0
  }
  return target.el.scrollTop
}

export function resetDiscoverTopChromeHide(): void {
  applyDiscoverChromeMode('full')
}

export function useDiscoverTopChromeHide(enabled: boolean) {
  const pathname = usePathname()
  const lastY = useRef(0)
  const modeRef = useRef<DiscoverChromeMode | 'full'>('full')

  useEffect(() => {
    applyDiscoverChromeMode('full')
    if (!enabled) {
      return
    }

    let target: DiscoverScrollTarget | null = null
    let raf = 0

    const onScroll = () => {
      if (!target) return
      const y = readDiscoverScrollY(target)
      const d = y - lastY.current
      const prev = modeRef.current === 'full' ? 'full' : modeRef.current
      const next = resolveDiscoverChromeMode(y, d, prev)
      if (next !== modeRef.current) {
        modeRef.current = next
        applyDiscoverChromeMode(next)
      }
      lastY.current = y
    }

    const cleanupListeners = () => {
      if (!target) return
      if (target.kind === 'window') {
        window.removeEventListener('scroll', onScroll)
      } else {
        target.el.removeEventListener('scroll', onScroll)
      }
    }

    const cleanup = () => {
      if (raf) cancelAnimationFrame(raf)
      cleanupListeners()
      target = null
      modeRef.current = 'full'
      applyDiscoverChromeMode('full')
    }

    const attach = () => {
      target = resolveDiscoverScrollTarget()
      if (!target) return false
      lastY.current = readDiscoverScrollY(target)
      const feedMode = resolveFeedChromeModeFromScrollTop(lastY.current)
      const initial: DiscoverChromeMode = feedMode === 'hidden' ? 'hidden' : 'full'
      modeRef.current = initial
      applyDiscoverChromeMode(initial)
      if (target.kind === 'window') {
        window.addEventListener('scroll', onScroll, { passive: true })
      } else {
        target.el.addEventListener('scroll', onScroll, { passive: true })
      }
      return true
    }

    if (!attach()) {
      raf = requestAnimationFrame(() => {
        raf = 0
        if (!attach()) cleanup()
      })
    }

    return cleanup
  }, [enabled, pathname])

  useEffect(() => {
    if (!enabled) applyDiscoverChromeMode('full')
  }, [enabled, pathname])
}