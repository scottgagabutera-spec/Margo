/** Shorts frame sizing — 9:16 card centered in the pager viewport. */

import {
  MOBILE_FEED_SECONDARY_H_PX,
  MOBILE_TAB_BAR_LAYOUT_H_PX,
} from '@/lib/mobile-chrome-tokens'

export type ShortsFrameLayout = {
  frameWidthPx: number
  frameHeightPx: number
  columns: 1
  slideStridePx: number
  scrollAreaHeightPx: number
}

export const SHORTS_DESKTOP_MIN_WIDTH = 640
export const SHORTS_SIDE_MARGIN_PX = 24
/** Width cap as a fraction of the viewport (mobile Shorts). */
export const SHORTS_WIDTH_RATIO = 0.75
/** Minimum vertical breathing room above + below the frame inside the slide. */
export const SHORTS_VERTICAL_GAP_TOTAL_PX = 48
/** Minimum gap below the feed sub-tab pill and above the bottom tab bar (mobile). */
export const SHORTS_BELOW_PILL_PX = 12
export const SHORTS_ABOVE_TABBAR_PX = 12
/** @deprecated use 2 * SHORTS_SIDE_MARGIN_PX */
export const SHORTS_PHONE_WIDTH_MARGIN = 2 * SHORTS_SIDE_MARGIN_PX
export const SHORTS_ARROW_SIZE_PX = 52
export const SHORTS_ARROW_GAP_PX = 24
export const SHORTS_DESKTOP_VERTICAL_RESERVE = 0

export type ShortsChromeInput = {
  navPx: number
  feedTabBarPx: number
  vibeBarPx: number
  mobileTabBarPx: number
  belowPillPx?: number
  aboveTabBarPx?: number
}

export function shortsTopChromePx(chrome: ShortsChromeInput): number {
  return chrome.navPx + chrome.feedTabBarPx + chrome.vibeBarPx
}

export function readMobileViewportHeight(): number {
  if (typeof window === 'undefined') return 0
  const vv = window.visualViewport?.height
  if (typeof vv === 'number' && vv > 0) return vv
  return window.innerHeight
}

export function computeShortsScrollAreaHeight(
  viewportHeight: number,
  chrome: ShortsChromeInput,
  desktop: boolean,
): number {
  const top = shortsTopChromePx(chrome)
  if (desktop) {
    return Math.max(200, viewportHeight - top)
  }
  const belowPill = chrome.belowPillPx ?? 0
  const aboveTab = chrome.aboveTabBarPx ?? 0
  return Math.max(120, viewportHeight - top - chrome.mobileTabBarPx - belowPill - aboveTab)
}

/**
 * Mobile: frameWidth = min(SHORTS_WIDTH_RATIO × W, (availableHeight − 48) × 9/16).
 * Desktop: prior width/height binding inside arrows.
 */
export function computeShortsCardDimensions(
  viewportWidthPx: number,
  availableHeightPx: number,
  options?: { desktop?: boolean },
): { frameWidthPx: number; frameHeightPx: number } {
  const desktop = options?.desktop === true
  if (desktop) {
    const innerW = Math.max(1, viewportWidthPx - 2 * SHORTS_SIDE_MARGIN_PX)
    const innerH = Math.max(1, availableHeightPx)
    const byHeight = innerH * (9 / 16)
    const frameWidthPx = Math.min(innerW, byHeight)
    const frameHeightPx = frameWidthPx * (16 / 9)
    return { frameWidthPx, frameHeightPx }
  }
  const byWidth = SHORTS_WIDTH_RATIO * viewportWidthPx
  const byHeight = Math.max(0, availableHeightPx - SHORTS_VERTICAL_GAP_TOTAL_PX) * (9 / 16)
  const frameWidthPx = Math.min(byWidth, byHeight)
  const frameHeightPx = frameWidthPx * (16 / 9)
  return { frameWidthPx, frameHeightPx }
}

export function computeShortsPhoneFrameLayout(
  viewportWidth: number,
  scrollAreaHeightPx: number,
): ShortsFrameLayout {
  const { frameWidthPx, frameHeightPx } = computeShortsCardDimensions(
    viewportWidth,
    scrollAreaHeightPx,
  )
  return {
    frameWidthPx,
    frameHeightPx,
    columns: 1,
    slideStridePx: scrollAreaHeightPx,
    scrollAreaHeightPx,
  }
}

export function computeShortsDesktopFrameLayout(
  viewportWidth: number,
  scrollAreaHeightPx: number,
): ShortsFrameLayout {
  const availableW =
    viewportWidth - 2 * (SHORTS_ARROW_SIZE_PX + SHORTS_ARROW_GAP_PX)
  const { frameWidthPx, frameHeightPx } = computeShortsCardDimensions(
    availableW,
    scrollAreaHeightPx - SHORTS_DESKTOP_VERTICAL_RESERVE,
    { desktop: true },
  )
  return {
    frameWidthPx,
    frameHeightPx,
    columns: 1,
    slideStridePx: scrollAreaHeightPx,
    scrollAreaHeightPx,
  }
}

export function computeShortsFrameLayoutForViewport(
  viewportWidth: number,
  viewportHeight: number,
  chrome: ShortsChromeInput,
): ShortsFrameLayout {
  const desktop = viewportWidth >= SHORTS_DESKTOP_MIN_WIDTH
  const scrollAreaHeightPx = computeShortsScrollAreaHeight(
    viewportHeight,
    chrome,
    desktop,
  )
  if (desktop) {
    return computeShortsDesktopFrameLayout(viewportWidth, scrollAreaHeightPx)
  }
  return computeShortsPhoneFrameLayout(viewportWidth, scrollAreaHeightPx)
}

/** Fixed-token chrome for Feed mobile Shorts (nav hidden, pill + tab bar only). */
export function shortsMobileFeedChromeInput(): ShortsChromeInput {
  return {
    navPx: 0,
    feedTabBarPx: MOBILE_FEED_SECONDARY_H_PX,
    vibeBarPx: 0,
    mobileTabBarPx: MOBILE_TAB_BAR_LAYOUT_H_PX,
    belowPillPx: SHORTS_BELOW_PILL_PX,
    aboveTabBarPx: SHORTS_ABOVE_TABBAR_PX,
  }
}