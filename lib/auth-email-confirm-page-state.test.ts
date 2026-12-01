import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveEmailConfirmPageState } from './auth-email-confirm-page-state.ts'

test('ready when token_hash in hash', () => {
  const s = resolveEmailConfirmPageState('', '#token_hash=abc&type=signup')
  assert.equal(s.kind, 'ready')
  if (s.kind === 'ready') {
    assert.equal(s.tokenHash, 'abc')
    assert.equal(s.pkceCode, null)
  }
})

test('ready when pkce code in query', () => {
  const s = resolveEmailConfirmPageState('?code=pkce123', '')
  assert.equal(s.kind, 'ready')
  if (s.kind === 'ready') {
    assert.equal(s.pkceCode, 'pkce123')
  }
})

test('invalid_link when no params', () => {
  assert.deepEqual(resolveEmailConfirmPageState('', ''), { kind: 'invalid_link' })
})

test('url_error when otp_expired in hash', () => {
  const s = resolveEmailConfirmPageState('', '#error=access_denied&error_code=otp_expired')
  assert.equal(s.kind, 'url_error')
})