import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  buildFeedLyricsSnapshotPayload,
  FEED_LYRICS_SNAPSHOT_MAX_AGE_MS,
  isFeedLyricsSnapshotValid,
  mergeFeedPostsPreservingViewport,
  trimPostsForSnapshot,
} from './feed-lyrics-snapshot.ts'

test('trimPostsForSnapshot caps at 20', () => {
  const posts = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}` })) as never[]
  assert.equal(trimPostsForSnapshot(posts).length, 20)
})

test('snapshot expires after 30 minutes', () => {
  const snap = buildFeedLyricsSnapshotPayload({
    userId: 'u1',
    tab: 'lyrics',
    posts: [{ id: 'a' } as never],
    anchor: null,
  })
  const expired = { ...snap, at: Date.now() - FEED_LYRICS_SNAPSHOT_MAX_AGE_MS - 1 }
  assert.equal(isFeedLyricsSnapshotValid(expired, { userId: 'u1', now: Date.now() }), false)
})

test('mergeFeedPostsPreservingViewport keeps visible order', () => {
  const prev = [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }] as never[]
  const incoming = [{ id: 'b', text: 'B2' }, { id: 'c', text: 'C' }] as never[]
  const out = mergeFeedPostsPreservingViewport(prev, incoming)
  assert.deepEqual(out.map((p) => p.id), ['a', 'b', 'c'])
  assert.equal((out[1] as { text: string }).text, 'B2')
})

test('anchor scroll uses post id offset', () => {
  const src = fs.readFileSync('lib/feed-lyrics-snapshot.ts', 'utf8')
  assert.match(src, /getElementById\(`feed-post-\$\{anchor\.postId\}`\)/)
})