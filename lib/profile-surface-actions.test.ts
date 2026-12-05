import assert from 'node:assert/strict'
import test from 'node:test'
import { profileSurfaceActionKeys } from './profile-surface-actions.ts'

test('own profile action set', () => {
  assert.deepEqual(profileSurfaceActionKeys({ isOwnProfile: true, signedOut: false }), [
    'edit',
    'studio',
    'message',
    'share',
  ])
})

test('visitor profile action set', () => {
  assert.deepEqual(profileSurfaceActionKeys({ isOwnProfile: false, signedOut: false }), [
    'follow',
    'message',
    'share',
  ])
})

test('signed-out visitor action set', () => {
  assert.deepEqual(profileSurfaceActionKeys({ isOwnProfile: false, signedOut: true }), ['follow'])
})