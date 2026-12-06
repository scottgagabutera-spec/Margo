/** Shorts frame sizing — one card per viewport, 9:16 on desktop/tablet, phone width-led. */

export type ShortsFrameLayout = {
  frameWidthPx: number
  frameHeightPx: number
  columns: 1
  slideStridePx: number
  scrollAreaHeightPx: number
}

export const SHORTS_DESKTOP_MIN_WIDTH = 640
export const SHORTS_DESKTOP_MAX_FRAME_W = 420
export const SHORTS_DESKTOP_MAX_FRAME_H = 960
export const SHORTS_DESKTOP_VERTICAL_RESERVE = 48
export const SHORTS_ARROW_SIZE_PX = 52
export const SHORTS_ARROW_GAP_PX = 24
/** Horizontal inset on each side of the Shorts card + action rail column. */
export const SHORTS_SIDE_MARGIN_PX = 12
/** Reserved column inside the viewport for a future action rail (empty today). */
export const SHORTS_ACTION_RAIL_PX = 48
/** @deprecated use SHORTS_SIDE_MARGIN_PX * 2 + SHORTS_ACTION_RAIL_PX */
export const SHORTS_PHONE_WIDTH_MARGIN = SHORTS_SIDE_MARGIN_PX * 2 + SHORTS_ACTION_RAIL_PX
/** Keep stride === visible card so snap never leaves a half card. */
export const SHORTS_PHONE_BOTTOM_RESERVE = 0

export type ShortsChromeInput = {
  navPx: number
  feedTabBarPx: number
  vibeBarPx: number
  mobileTabBarPx: number
}

export function shortsTopChromePx(chrome: ShortsChromeInput): number {
  return chrome.navPx + chrome.feedTabBarPx + chrome.vibeBarPx
}

/** Visible scrollport height for the Shorts pager. */
export function computeShortsScrollAreaHeight(
  viewportHeight: number,
  chrome: ShortsChromeInput,
  desktop: boolean,
): number {
  const top = shortsTopChromePx(chrome)
  if (desktop) {
    return Math.max(200, viewportHeight - top)
  }
  return Math.max(200, viewportHeight - top - chrome.mobileTabBarPx)
}

export function computeShortsPhoneFrameLayout(
  viewportWidth: number,
  scrollAreaHeightPx: number,
): ShortsFrameLayout {
  const usableW =
    viewportWidth - 2 * SHORTS_SIDE_MARGIN_PX - SHORTS_ACTION_RAIL_PX
  let frameWidthPx = Math.max(160, Math.min(SHORTS_DESKTOP_MAX_FRAME_W, usableW))
  let frameHeightPx = frameWidthPx * (16 / 9)
  if (frameHeightPx > scrollAreaHeightPx - SHORTS_PHONE_BOTTOM_RESERVE) {
    frameHeightPx = Math.max(160, scrollAreaHeightPx - SHORTS_PHONE_BOTTOM_RESERVE)
    frameWidthPx = Math.min(SHORTS_DESKTOP_MAX_FRAME_W, frameHeightPx * (9 / 16))
  }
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
  const maxWFromViewport =
    viewportWidth
    - 2 * (SHORTS_ARROW_SIZE_PX + SHORTS_ARROW_GAP_PX)
    - 2 * SHORTS_SIDE_MARGIN_PX
    - SHORTS_ACTION_RAIL_PX
  let frameHeightPx = Math.min(
    SHORTS_DESKTOP_MAX_FRAME_H,
    Math.max(200, scrollAreaHeightPx - SHORTS_DESKTOP_VERTICAL_RESERVE),
  )
  let frameWidthPx = Math.min(SHORTS_DESKTOP_MAX_FRAME_W, frameHeightPx * (9 / 16))
  if (frameWidthPx > maxWFromViewport) {
    frameWidthPx = Math.max(160, Math.min(SHORTS_DESKTOP_MAX_FRAME_W, maxWFromViewport))
    frameHeightPx = frameWidthPx * (16 / 9)
  }
  frameHeightPx = Math.min(
    frameHeightPx,
    scrollAreaHeightPx - SHORTS_DESKTOP_VERTICAL_RESERVE,
    SHORTS_DESKTOP_MAX_FRAME_H,
  )
  frameWidthPx = Math.min(SHORTS_DESKTOP_MAX_FRAME_W, frameHeightPx * (9 / 16))
  return {
    frameWidthPx,
    frameHeightPx,
    columns: 1,
    slideStridePx: scrollAreaHeightPx,
    scrollAreaHeightPx,
  }
}

/** @deprecated use computeShortsDesktopFrameLayout */
export function computeShortsFrameLayout(
  viewportWidth: number,
  viewportHeight: number,
  chromeTopPx: number,
  _chromeBottomPx: number,
): ShortsFrameLayout {
  const scrollAreaHeightPx = Math.max(200, viewportHeight - chromeTopPx)
  return computeShortsDesktopFrameLayout(viewportWidth, scrollAreaHeightPx)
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
