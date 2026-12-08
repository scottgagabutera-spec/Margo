/** Shorts frame sizing — 9:16 card centered in the pager viewport. */

export type ShortsFrameLayout = {
  frameWidthPx: number
  frameHeightPx: number
  columns: 1
  slideStridePx: number
  scrollAreaHeightPx: number
}

export const SHORTS_DESKTOP_MIN_WIDTH = 640
export const SHORTS_SIDE_MARGIN_PX = 24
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
 * Binding: width = min(availableWidth − 2×12px, availableHeight × 9/16); height = width × 16/9.
 */
export function computeShortsCardDimensions(
  availableWidthPx: number,
  availableHeightPx: number,
): { frameWidthPx: number; frameHeightPx: number } {
  const innerW = Math.max(1, availableWidthPx - 2 * SHORTS_SIDE_MARGIN_PX)
  const innerH = Math.max(1, availableHeightPx)
  const byHeight = innerH * (9 / 16)
  const frameWidthPx = Math.max(120, Math.min(innerW, byHeight))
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