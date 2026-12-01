import assert from 'node:assert/strict'
import test from 'node:test'
import { parseOperatorSessionHint } from './operator-session-cookie.ts'
import { resolveAdminAppProxyGate } from './admin-proxy-gate.ts'

const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

/**
 * Admin document gate must treat forged cookie hints as non-authoritative:
 * proxy always uses profileIsAdminByUserId for /admin; layout uses getServerAdminVerified.
 * This test documents that a consumer with a forged ":1" cookie still fails the admin gate
 * when isOperator is false (DB authority).
 */
test('signed non-operator cannot pass admin proxy gate even if cookie parsing were abused', () => {
  const forgedCookieSaysOperator = parseOperatorSessionHint(`${USER}:1`, USER)
  assert.equal(forgedCookieSaysOperator, true)
  const dbSaysNotOperator = false
  assert.deepEqual(resolveAdminAppProxyGate('/admin', true, dbSaysNotOperator), {
    action: 'redirect',
    destination: '/feed',
  })
})