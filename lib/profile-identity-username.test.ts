import assert from 'node:assert/strict'
import test from 'node:test'
import { coerceProfileUsername } from './profile-identity-username.ts'

test('coerceProfileUsername keeps valid handles', () => {
  assert.equal(coerceProfileUsername('  scott  '), 'scott')
})

test('coerceProfileUsername mints temp handle when row username missing', () => {
  const v = coerceProfileUsername(null)
  assert.match(v, /^member\d+$/)
})