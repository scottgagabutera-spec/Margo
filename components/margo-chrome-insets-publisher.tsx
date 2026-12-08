'use client'

import { useLayoutEffect } from 'react'
import { usePathname } from 'next/navigation'
import { measureMargoHeaderBottom, resolveMargoHeaderBandElement } from '@/lib/margo-header-band'
import { MARGO_CHROME_SELECTORS, publishRootChromePx } from '@/lib/margo-chrome-vars'
import {
  DISCOVER_MOBILE_NAV_ROW_H_PX,
} from '@/lib/discover-chrome-tokens'
import {
  MOBILE_LOGO_BAR_H_PX,
  MOBILE_SECONDARY_CHROME_H_PX,
  type MobilePrimaryChromeSurface,
} from '@/lib/mobile-primary-chrome-surface'

function chromeBarHeight(el: HTMLElement | null): number {
  if (!el) return 0
  const cs = getComputedStyle(el)
  if (cs.display === 'none' || cs.visibility === 'hidden') return 0
  return el.offsetHeight
}

function mobileTabBarHeight(el: HTMLElement | null): number {
  if (document.documentElement.hasAttribute('data-margo-keyboard')) return 0
  return chromeBarHeight(el)
}

/**
 * Single ResizeObserver publisher for app chrome heights on :root.
 * Publishes --margo-header-h, --nav-height (alias), --margo-feed-tab-bar-h, --margo-tabbar-h.
 */
export function MargoChromeInsetsPublisher() {
  const pathname = usePathname()

  useLayoutEffect(() => {
    const root = document.documentElement
    const observers: ResizeObserver[] = []
    const observed = new WeakSet<Element>()

    const publishHeader = () => {
      const surface = root.getAttribute(
        'data-margo-mobile-chrome-surface',
      ) as MobilePrimaryChromeSurface | null
      if (surface) {
        const shorts = root.getAttribute('data-margo-feed-chrome') === 'shorts'
        if (shorts) {
          publishRootChromePx('--margo-header-h', 0, { allowZero: true })
          publishRootChromePx('--nav-height', 0, { allowZero: true })
          publishRootChromePx('--margo-header-bottom', 0, { allowZero: true })
          return
        }
        publishRootChromePx('--margo-header-h', MOBILE_LOGO_BAR_H_PX)
        publishRootChromePx('--nav-height', MOBILE_LOGO_BAR_H_PX)
        publishRootChromePx('--margo-header-bottom', MOBILE_LOGO_BAR_H_PX)
        return
      }
      if (root.hasAttribute('data-margo-discover-scroll-chrome')) {
        publishRootChromePx('--margo-header-h', DISCOVER_MOBILE_NAV_ROW_H_PX)
        publishRootChromePx('--nav-height', DISCOVER_MOBILE_NAV_ROW_H_PX)
        publishRootChromePx('--margo-header-bottom', DISCOVER_MOBILE_NAV_ROW_H_PX)
        return
      }
      const { bottom, height } = measureMargoHeaderBottom()
      publishRootChromePx('--margo-header-h', height)
      publishRootChromePx('--nav-height', height)
      publishRootChromePx('--margo-header-bottom', bottom)
    }

    const bind = (el: Element | null, onMeasure: () => void) => {
      if (!el || !(el instanceof HTMLElement)) {
        onMeasure()
        return
      }
      if (!observed.has(el)) {
        observed.add(el)
        onMeasure()
        if (typeof ResizeObserver !== 'undefined') {
          const ro = new ResizeObserver(onMeasure)
          ro.observe(el)
          observers.push(ro)
        }
      } else {
        onMeasure()
      }
    }

    const publishFeedTabs = () => {
      /** Fixed layout tokens — do not measure the tab bar (breaks hide/show + scroll pad). */
      const surface = root.getAttribute(
        'data-margo-mobile-chrome-surface',
      ) as MobilePrimaryChromeSurface | null
      const tabH = surface === 'feed' ? MOBILE_SECONDARY_CHROME_H_PX : 44
      publishRootChromePx('--margo-feed-tab-bar-h', tabH)
    }

    const publishTabBar = () => {
      const el = document.querySelector(MARGO_CHROME_SELECTORS.mobileTabBar)
      bind(el, () => {
        const node = document.querySelector(MARGO_CHROME_SELECTORS.mobileTabBar)
        publishRootChromePx(
          '--margo-tabbar-h',
          mobileTabBarHeight(node instanceof HTMLElement ? node : null),
        )
      })
    }

    const syncAll = () => {
      publishHeader()
      const { el: headerNode } = resolveMargoHeaderBandElement()
      bind(headerNode, publishHeader)
      publishFeedTabs()
      publishTabBar()
    }

    syncAll()

    const onViewport = () => syncAll()
    window.addEventListener('resize', onViewport)
    window.visualViewport?.addEventListener('resize', onViewport)

    let domRaf = 0
    const scheduleDom = () => {
      if (domRaf) return
      domRaf = window.requestAnimationFrame(() => {
        domRaf = 0
        syncAll()
      })
    }
    const domMo = new MutationObserver(scheduleDom)
    domMo.observe(document.body, { childList: true, subtree: true })

    const attrMo = new MutationObserver(() => {
      publishHeader()
      publishFeedTabs()
      publishTabBar()
    })
    attrMo.observe(root, {
      attributes: true,
      attributeFilter: [
        'data-margo-keyboard',
        'data-margo-mobile-chrome-surface',
        'data-margo-discover-scroll-chrome',
        'data-margo-feed-chrome',
      ],
    })

    return () => {
      observers.forEach((ro) => ro.disconnect())
      domMo.disconnect()
      attrMo.disconnect()
      window.removeEventListener('resize', onViewport)
      window.visualViewport?.removeEventListener('resize', onViewport)
      if (domRaf) window.cancelAnimationFrame(domRaf)
    }
  }, [pathname])

  return null
}
