import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

test('fetchLyricMoments uses pagination not bare select all', async () => {
  const src = readFileSync(new URL('./primary-tab-prefetch.ts', import.meta.url), 'utf8')
  assert.match(src, /fetchLyricMomentsPaginated/)
  assert.doesNotMatch(src, /\.from\('lyric_lines'\)\.select\(LYRIC_MOMENT_LINE_SELECT\)\s*$/)
})

test('warmLyricMomentsForFeedShorts caps rows', async () => {
  const src = readFileSync(new URL('./primary-tab-prefetch.ts', import.meta.url), 'utf8')
  assert.match(src, /warmLyricMomentsForFeedShorts/)
  assert.match(src, /FEED_SHORTS_LYRIC_MOMENTS_MAX_ROWS/)
})