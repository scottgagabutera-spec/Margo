import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROFILE_AVATAR_BUCKET,
  profileAvatarObjectPath,
} from './profile-avatar-upload-path.ts'
import { profileMediaObjectKey } from './r2/profile-media-keys.ts'

test('legacy avatars bucket path helpers remain for purge / deletion scripts', () => {
  assert.equal(PROFILE_AVATAR_BUCKET, 'avatars')
  assert.equal(profileAvatarObjectPath('uid-1', 'photo.PNG'), 'uid-1/avatar.PNG')
})

test('new profile media uploads use R2 users/ prefix', () => {
  assert.equal(profileMediaObjectKey('uid-1', 'avatar', 'jpg'), 'users/uid-1/avatar.jpg')
})
