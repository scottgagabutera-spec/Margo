import assert from 'node:assert/strict'
import test from 'node:test'
import { signinConfirmationFromLocation } from './signin-confirmation-callback.ts'

test('expired email confirm link shows message not success banner', () => {
  const r = signinConfirmationFromLocation(
    '?confirmed=1',
    '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
    true,
  )
  assert.equal(r.banner, null)
  assert.match(r.error ?? '', /expired/i)
  assert.equal(r.showEmailForm, true)
})

test('confirmed query without error shows success banner', () => {
  const r = signinConfirmationFromLocation('?confirmed=1', '', true)
  assert.equal(r.banner, 'Email confirmed. Sign in.')
  assert.equal(r.error, null)
})