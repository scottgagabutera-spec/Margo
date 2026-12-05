import assert from 'node:assert/strict'
import test from 'node:test'
import { estimateProfileTabsTopY } from './profile-surface-tabs-offset.ts'

const SAFE = 47 // typical iPhone safe area inset top

test('mobile tabs row top estimate (~680px visible, links row for artist)', () => {
  const opts = {
    safeAreaTopPx: SAFE,
    visibleViewportPx: 680,
    socialInHeader: false,
    compactMemoryEmpty: true,
    hasProfileLinksRow: true,
  }
  const listener = estimateProfileTabsTopY({
    preset: 'listener',
    ...opts,
    hasProfileLinksRow: false,
  })
  const artistFull = estimateProfileTabsTopY({
    preset: 'artist',
    ...opts,
    hasFavorites: false,
  })
  assert.equal(listener, 575)
  assert.equal(artistFull, 671)
})