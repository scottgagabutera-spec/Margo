import assert from 'node:assert/strict'
import test from 'node:test'
import { parseEmailConfirmCallback } from './auth-email-confirm.ts'

test('parseEmailConfirmCallback reads token_hash from hash', () => {
  const r = parseEmailConfirmCallback('', '#token_hash=abc&type=signup&')
  assert.equal(r.tokenHash, 'abc')
  assert.equal(r.otpType, 'signup')
})

test('parseEmailConfirmCallback defaults otp type when missing', () => {
  const r = parseEmailConfirmCallback('?token_hash=xyz', '')
  assert.equal(r.tokenHash, 'xyz')
  assert.equal(r.otpType, 'signup')
})

test('parseEmailConfirmCallback reads pkce code', () => {
  const r = parseEmailConfirmCallback('?code=abc', '')
  assert.equal(r.pkceCode, 'abc')
  assert.equal(r.tokenHash, null)
})