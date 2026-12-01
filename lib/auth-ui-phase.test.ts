import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveAuthUiPhase } from './auth-ui-phase.ts'

test('resolveAuthUiPhase unknown while auth loading', () => {
  assert.equal(resolveAuthUiPhase(true, null), 'unknown')
  assert.equal(resolveAuthUiPhase(true, { isAnonymous: false }), 'unknown')
})

test('resolveAuthUiPhase signed-out when loaded without user', () => {
  assert.equal(resolveAuthUiPhase(false, null), 'signed-out')
  assert.equal(resolveAuthUiPhase(false, { isAnonymous: true }), 'signed-out')
})

test('resolveAuthUiPhase signed-in when user present', () => {
  assert.equal(resolveAuthUiPhase(false, { isAnonymous: false }), 'signed-in')
})