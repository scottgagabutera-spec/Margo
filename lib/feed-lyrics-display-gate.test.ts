import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  shouldDeferMemoryPromoInsert,
  shouldIncludeMemoryPromoBlocks,
  shouldShowFeedSkeleton,
} from './feed-lyrics-display-gate.ts'

test('shouldShowFeedSkeleton — cold load only', () => {
  assert.equal(
    shouldShowFeedSkeleton({ loading: true, postsLength: 0, seeded: false, hasCachedFeedPosts: false, hasSnapshotPosts: false }),
    true,
  )
  assert.equal(
    shouldShowFeedSkeleton({ loading: true, postsLength: 0, seeded: false, hasCachedFeedPosts: false, hasSnapshotPosts: true }),
    false,
  )
  assert.equal(
    shouldShowFeedSkeleton({ loading: true, postsLength: 3, seeded: true, hasCachedFeedPosts: false }),
    false,
  )
  assert.equal(
    shouldShowFeedSkeleton({ loading: false, postsLength: 0, seeded: true, hasCachedFeedPosts: true }),
    false,
  )
})

test('shouldIncludeMemoryPromoBlocks — waits for count when signed in', () => {
  assert.equal(
    shouldIncludeMemoryPromoBlocks({ signedIn: true, ownMemoryCount: null, deferPromoInsert: false }),
    false,
  )
  assert.equal(
    shouldIncludeMemoryPromoBlocks({ signedIn: true, ownMemoryCount: 2, deferPromoInsert: false }),
    true,
  )
  assert.equal(
    shouldIncludeMemoryPromoBlocks({ signedIn: true, ownMemoryCount: 0, deferPromoInsert: true }),
    false,
  )
})

test('shouldDeferMemoryPromoInsert when posts visible before count', () => {
  assert.equal(
    shouldDeferMemoryPromoInsert({
      listReady: true,
      lyricPostCount: 4,
      signedIn: true,
      ownMemoryCount: null,
    }),
    true,
  )
  assert.equal(
    shouldDeferMemoryPromoInsert({
      listReady: false,
      lyricPostCount: 4,
      signedIn: true,
      ownMemoryCount: null,
    }),
    false,
  )
})

test('ownMemoryCount not reset in feed page effect', () => {
  const src = fs.readFileSync('app/feed/page.tsx', 'utf8')
  assert.doesNotMatch(src, /setOwnMemoryCount\(null\)\s*\n\s*void supabase/)
})