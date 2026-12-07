import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { shouldSyncBufferAfterSnapshotBoot } from './feed-snapshot-buffer-sync.ts'

test('pending pill count comes from useNewItemsBuffer not snapshot module', () => {
  const buf = fs.readFileSync('hooks/useNewItemsBuffer.ts', 'utf8')
  const snap = fs.readFileSync('lib/feed-lyrics-snapshot.ts', 'utf8')
  assert.match(buf, /pendingCount: pendingIds\.length/)
  assert.match(buf, /brandNew = live\.filter/)
  assert.doesNotMatch(buf, /FEED_LYRICS_SNAPSHOT/)
  assert.match(snap, /FEED_LYRICS_SNAPSHOT_MAX_POSTS = 20/)
})

test('shouldSyncBufferAfterSnapshotBoot clears false pending after load at top', () => {
  assert.equal(
    shouldSyncBufferAfterSnapshotBoot({
      hadSnapshotPosts: true,
      loading: false,
      scrollTopPx: 0,
    }),
    true,
  )
  assert.equal(
    shouldSyncBufferAfterSnapshotBoot({
      hadSnapshotPosts: true,
      loading: false,
      scrollTopPx: 120,
    }),
    false,
  )
  assert.equal(
    shouldSyncBufferAfterSnapshotBoot({
      hadSnapshotPosts: false,
      loading: false,
      scrollTopPx: 0,
    }),
    false,
  )
})