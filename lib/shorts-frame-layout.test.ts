import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  computeShortsCardDimensions,
  computeShortsFrameLayoutForViewport,
  SHORTS_DESKTOP_MIN_WIDTH,
  SHORTS_VERTICAL_GAP_TOTAL_PX,
  SHORTS_WIDTH_RATIO,
} from './shorts-frame-layout.ts'

const CHROME = { navPx: 72, feedTabBarPx: 40, vibeBarPx: 0, mobileTabBarPx: 80 }

function layout(w: number, h: number) {
  return computeShortsFrameLayoutForViewport(w, h, CHROME)
}

function scrollAreaHeight(h: number, desktop: boolean) {
  const top = CHROME.navPx + CHROME.feedTabBarPx
  return desktop ? Math.max(200, h - top) : Math.max(120, h - top - CHROME.mobileTabBarPx)
}

function expectedCard(w: number, h: number, desktop: boolean) {
  const scroll = scrollAreaHeight(h, desktop)
  const availW = desktop ? w - 2 * (52 + 24) : w
  if (desktop) {
    return computeShortsCardDimensions(availW, scroll, { desktop: true })
  }
  const byWidth = SHORTS_WIDTH_RATIO * w
  const byHeight = Math.max(0, scroll - SHORTS_VERTICAL_GAP_TOTAL_PX) * (9 / 16)
  const frameWidthPx = Math.min(byWidth, byHeight)
  const frameHeightPx = frameWidthPx * (16 / 9)
  return { frameWidthPx, frameHeightPx }
}

describe('computeShortsFrameLayoutForViewport', () => {
  it('desktop frame height never exceeds scroll area', () => {
    const l = layout(834, 900)
    assert.equal(l.columns, 1)
    assert.ok(l.frameHeightPx <= l.scrollAreaHeightPx + 1)
    assert.ok(Math.abs(l.frameWidthPx / l.frameHeightPx - 9 / 16) < 0.02)
  })

  const viewports: [number, number][] = [
    [360, 640],
    [412, 915],
    [1280, 800],
    [390, 844],
    [1920, 1080],
  ]

  for (const [w, h] of viewports) {
    it(`binding card size ${w}x${h}`, () => {
      const desktop = w >= SHORTS_DESKTOP_MIN_WIDTH
      const exp = expectedCard(w, h, desktop)
      const l = layout(w, h)
      assert.equal(l.frameWidthPx, exp.frameWidthPx)
      assert.equal(l.frameHeightPx, exp.frameHeightPx)
      assert.equal(l.slideStridePx, l.scrollAreaHeightPx)
    })
  }
})