import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

test('useFeedShortsClips uses feed-shorts scope and playback resolver', () => {
  const src = readFileSync(new URL('./useFeedShortsClips.ts', import.meta.url), 'utf8')
  assert.match(src, /scope:\s*'feed-shorts'/)
  assert.match(src, /resolveFeedShortsPlaybackUrl/)
})