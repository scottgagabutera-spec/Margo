import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { FEED_REALTIME_REFETCH_DEBOUNCE_MS } from '../lib/feed-realtime-refetch.ts'

test('feed posts realtime uses trailing debounce constant', async () => {
  assert.equal(FEED_REALTIME_REFETCH_DEBOUNCE_MS, 1500)
  const src = await readFile(new URL('./usePosts.ts', import.meta.url), 'utf8')
  assert.match(src, /FEED_REALTIME_REFETCH_DEBOUNCE_MS/)
  assert.match(src, /scheduleDebouncedRefetch/)
  assert.match(src, /ownInsert/)
  assert.match(src, /payload\.eventType === 'INSERT'/)
  const handler = src.slice(src.indexOf("'postgres_changes'"), src.indexOf('next.subscribe()'))
  assert.match(handler, /scheduleDebouncedRefetch\(\)/)
  assert.doesNotMatch(handler, /=>\s*\{\s*if \(!active\) return\s*void load\(true\)/)
})