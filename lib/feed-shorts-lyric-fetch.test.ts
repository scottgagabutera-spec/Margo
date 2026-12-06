import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

test('eligible moment pool drives Shorts warm path', async () => {
  const src = readFileSync(new URL('./primary-tab-prefetch.ts', import.meta.url), 'utf8')
  assert.match(src, /fetchEligibleLyricMomentsForCatalog/)
  assert.match(src, /fetchEligibleSongMomentsPool/)
  assert.doesNotMatch(src, /FEED_SHORTS_LYRIC_MOMENTS_MAX_ROWS/)
})

test('invalidatePrimaryTabDiscoveryCaches is exported', () => {
  const src = readFileSync(new URL('./primary-tab-prefetch.ts', import.meta.url), 'utf8')
  assert.match(src, /export function invalidatePrimaryTabDiscoveryCaches/)
})