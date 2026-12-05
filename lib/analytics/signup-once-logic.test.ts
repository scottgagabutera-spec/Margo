import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { isNewAuthUserForSignup, signupTrackedStorageKey } from './signup-once-logic.ts'

describe('signup-once-logic', () => {
  test('new user window', () => {
    const now = Date.parse('2026-01-01T12:00:00Z')
    assert.equal(isNewAuthUserForSignup('2026-01-01T11:58:00Z', now), true)
    assert.equal(isNewAuthUserForSignup('2025-12-01T11:58:00Z', now), false)
  })

  test('storage key stable', () => {
    assert.equal(signupTrackedStorageKey('abc'), 'margo_signup_tracked_abc')
  })
})