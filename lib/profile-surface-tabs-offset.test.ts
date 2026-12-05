import assert from 'node:assert/strict'
import test from 'node:test'
import { estimateProfileTabsTopY } from './profile-surface-tabs-offset.ts'

const SAFE = 47 // typical iPhone safe area inset top

test('mobile tabs row top estimate on 390×844 (listener and artist must sit above 780)', () => {
  const listener = estimateProfileTabsTopY({ preset: 'listener', safeAreaTopPx: SAFE })
  const artistFull = estimateProfileTabsTopY({ preset: 'artist', safeAreaTopPx: SAFE, socialInHeader: true })
  assert.ok(listener < 780, `listener tabs top ${listener}px should be < 780 (estimate)`)
  assert.ok(artistFull < 780, `artist tabs top ${artistFull}px should be < 780 (estimate)`)
})