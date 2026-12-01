import assert from 'node:assert/strict'
import test from 'node:test'
import { resendSignupIndicatesConfirmedAccount } from './auth-signup-duplicate.ts'

test('detect confirmed account from resend error', () => {
  assert.equal(resendSignupIndicatesConfirmedAccount('User already confirmed'), true)
  assert.equal(resendSignupIndicatesConfirmedAccount('rate limit'), false)
})