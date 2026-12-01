import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveAdminAppProxyGate } from './admin-proxy-gate.ts'

test('resolveAdminAppProxyGate allows non-admin paths', () => {
  assert.deepEqual(resolveAdminAppProxyGate('/feed', false, false), { action: 'allow' })
  assert.deepEqual(resolveAdminAppProxyGate('/welcome', true, false), { action: 'allow' })
})

test('resolveAdminAppProxyGate blocks unsigned admin URLs', () => {
  assert.deepEqual(resolveAdminAppProxyGate('/admin', false, false), {
    action: 'redirect',
    destination: '/signin',
  })
  assert.deepEqual(resolveAdminAppProxyGate('/admin?section=artists', false, false), {
    action: 'redirect',
    destination: '/signin',
  })
})

test('resolveAdminAppProxyGate sends signed non-operators to feed', () => {
  assert.deepEqual(resolveAdminAppProxyGate('/admin', true, false), {
    action: 'redirect',
    destination: '/feed',
  })
})

test('resolveAdminAppProxyGate allows operators', () => {
  assert.deepEqual(resolveAdminAppProxyGate('/admin', true, true), { action: 'allow' })
})