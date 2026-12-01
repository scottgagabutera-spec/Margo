import assert from 'node:assert/strict'
import test from 'node:test'

/** Documents keepalive own-profile data source — must not mount global usePosts. */
export function shouldUseProfileAuthorPosts(isOwnKeepaliveProfile: boolean): boolean {
  return isOwnKeepaliveProfile
}

test('own keepalive profile uses author-scoped posts', () => {
  assert.equal(shouldUseProfileAuthorPosts(true), true)
  assert.equal(shouldUseProfileAuthorPosts(false), false)
})