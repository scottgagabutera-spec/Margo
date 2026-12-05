import assert from 'node:assert/strict'
import test from 'node:test'
import { estimateProfileTabsTopY } from './profile-surface-tabs-offset.ts'

const SAFE = 47 // typical iPhone safe area inset top

test('mobile tabs row top estimate (~680px visible, target <=660 from content top)', () => {
  const opts = { safeAreaTopPx: SAFE, visibleViewportPx: 680, socialInHeader: true, compactMemoryEmpty: true }
  const listener = estimateProfileTabsTopY({ preset: 'listener', ...opts })
  const artistFull = estimateProfileTabsTopY({
    preset: 'artist',
    ...opts,
    hasFavorites: false,
  })
  assert.ok(listener <= 660, `listener tabs top ${listener}px estimate should be <= 660`)
  assert.ok(artistFull <= 660, `artist tabs top ${artistFull}px estimate should be <= 660`)
})