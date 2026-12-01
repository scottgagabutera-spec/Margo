import assert from 'node:assert/strict'
import test from 'node:test'
import { profileMediaObjectKey } from './profile-media-keys.ts'

test('profile media keys are one stable object per kind', () => {
  assert.equal(profileMediaObjectKey('uid-1', 'avatar'), 'users/uid-1/avatar')
  assert.equal(profileMediaObjectKey('uid-1', 'cover'), 'users/uid-1/cover')
})