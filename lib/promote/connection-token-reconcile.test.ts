import assert from 'node:assert/strict'
import test from 'node:test'
import { isPromoteAccessTokenStale } from './connection-access-token-stale.ts'

test('isPromoteAccessTokenStale treats missing expiry as stale', () => {
  assert.equal(isPromoteAccessTokenStale(null), true)
  assert.equal(isPromoteAccessTokenStale(''), true)
})

test('isPromoteAccessTokenStale respects 60s skew buffer', () => {
  const soon = new Date(Date.now() + 30_000).toISOString()
  const later = new Date(Date.now() + 5 * 60_000).toISOString()
  assert.equal(isPromoteAccessTokenStale(soon), true)
  assert.equal(isPromoteAccessTokenStale(later), false)
})