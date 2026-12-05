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