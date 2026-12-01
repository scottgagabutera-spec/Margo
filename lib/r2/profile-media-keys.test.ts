import assert from 'node:assert/strict'
import test from 'node:test'
import { profileMediaObjectKey } from './profile-media-keys.ts'

test('profile media keys are user-scoped under users/', () => {
  assert.equal(profileMediaObjectKey('uid-1', 'avatar', 'png'), 'users/uid-1/avatar.png')
  assert.equal(profileMediaObjectKey('uid-1', 'cover', 'webp'), 'users/uid-1/cover.webp')
})