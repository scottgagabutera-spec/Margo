import assert from 'node:assert/strict'
import test from 'node:test'

test('useProfileAuthorPosts module exports hook', async () => {
  const mod = await import('./useProfileAuthorPosts.ts')
  assert.equal(typeof mod.useProfileAuthorPosts, 'function')
})