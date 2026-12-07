import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  shouldApplySnapshotFeedCatchUp,
  shouldSyncBufferAfterSnapshotBoot,
  shouldTreatBrandNewAsCatalogCatchUp,
} from './feed-snapshot-buffer-sync.ts'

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

test('shouldApplySnapshotFeedCatchUp merges full feed after trimmed snapshot seed', () => {
  const snap = ['a', 'b', 'c']
  assert.equal(
    shouldApplySnapshotFeedCatchUp({
      snapshotPostIds: snap,
      livePostIds: ['a', 'b', 'c', 'd', 'e'],
    }),
    true,
  )
  assert.equal(
    shouldApplySnapshotFeedCatchUp({
      snapshotPostIds: snap,
      livePostIds: ['a', 'b'],
    }),
    false,
  )
  assert.equal(
    shouldApplySnapshotFeedCatchUp({
      snapshotPostIds: [],
      livePostIds: ['a', 'b', 'c'],
    }),
    false,
  )
  assert.equal(
    shouldApplySnapshotFeedCatchUp({
      snapshotPostIds: snap,
      livePostIds: ['a', 'b', 'x'],
    }),
    false,
  )
})

test('shouldTreatBrandNewAsCatalogCatchUp ignores snapshot expansion, keeps head arrivals pending', () => {
  const displayed = [
    { id: 'p1', timestamp: 100 },
    { id: 'p2', timestamp: 90 },
  ]
  assert.equal(
    shouldTreatBrandNewAsCatalogCatchUp(displayed, [{ id: 'old', timestamp: 50 }]),
    true,
  )
  assert.equal(
    shouldTreatBrandNewAsCatalogCatchUp(displayed, [{ id: 'new', timestamp: 110 }]),
    false,
  )
  assert.equal(
    shouldTreatBrandNewAsCatalogCatchUp(displayed, [{ id: 'mid', timestamp: 100 }]),
    true,
  )
})