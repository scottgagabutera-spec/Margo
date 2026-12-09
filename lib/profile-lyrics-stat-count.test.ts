import assert from 'node:assert/strict'
import test from 'node:test'
import { profileLyricsStatCount } from './profile-lyrics-stat-count.ts'

test('visitor lyrics stat ignores inflated server count and uses public posts only', () => {
  assert.equal(
    profileLyricsStatCount({
      isOwnProfile: false,
      serverPostsCount: 12,
      publicPostsLoaded: 8,
      ownerTabCount: 0,
    }),
    8,
  )
})

test('owner lyrics stat prefers server count when present', () => {
  assert.equal(
    profileLyricsStatCount({
      isOwnProfile: true,
      serverPostsCount: 15,
      publicPostsLoaded: 8,
      ownerTabCount: 10,
    }),
    15,
  )
})

test('pending lyrics stat returns null instead of zero while bundle loads', () => {
  assert.equal(
    profileLyricsStatCount({
      isOwnProfile: true,
      serverPostsCount: null,
      publicPostsLoaded: 0,
      ownerTabCount: 0,
      pending: true,
    }),
    null,
  )
  assert.equal(
    profileLyricsStatCount({
      isOwnProfile: false,
      serverPostsCount: 3,
      publicPostsLoaded: 0,
      ownerTabCount: 0,
      pending: true,
    }),
    3,
  )
})