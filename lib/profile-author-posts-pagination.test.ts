import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROFILE_AUTHOR_POST_LIMIT,
  PROFILE_AUTHOR_POST_OLDER_SIZE,
  profileAuthorPostsHasMore,
} from './profile-author-posts-constants.ts'

test('profileAuthorPostsHasMore when under first page', () => {
  assert.equal(profileAuthorPostsHasMore(50, 50), false)
  assert.equal(profileAuthorPostsHasMore(PROFILE_AUTHOR_POST_LIMIT, PROFILE_AUTHOR_POST_LIMIT), true)
})

test('profileAuthorPostsHasMore ends when partial older page', () => {
  assert.equal(profileAuthorPostsHasMore(120, 20), false)
  assert.equal(
    profileAuthorPostsHasMore(
      100 + PROFILE_AUTHOR_POST_OLDER_SIZE,
      PROFILE_AUTHOR_POST_OLDER_SIZE,
    ),
    true,
  )
})
