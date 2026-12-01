import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatOperatorSessionCookie,
  parseOperatorSessionHint,
} from './operator-session-cookie.ts'

const USER_A = '11111111-1111-4111-8111-111111111111'
const USER_B = '22222222-2222-4222-8222-222222222222'

test('formatOperatorSessionCookie binds user id and flag', () => {
  assert.equal(formatOperatorSessionCookie(USER_A, true), `${USER_A}:1`)
  assert.equal(formatOperatorSessionCookie(USER_A, false), `${USER_A}:0`)
})

test('parseOperatorSessionHint accepts matching user', () => {
  assert.equal(parseOperatorSessionHint(`${USER_A}:1`, USER_A), true)
  assert.equal(parseOperatorSessionHint(`${USER_A}:0`, USER_A), false)
})

test('parseOperatorSessionHint rejects wrong user (different sign-in on device)', () => {
  assert.equal(parseOperatorSessionHint(`${USER_A}:1`, USER_B), null)
  assert.equal(parseOperatorSessionHint(`${USER_B}:0`, USER_A), null)
})

test('parseOperatorSessionHint rejects missing, forged bare flag, malformed', () => {
  assert.equal(parseOperatorSessionHint(undefined, USER_A), null)
  assert.equal(parseOperatorSessionHint('1', USER_A), null)
  assert.equal(parseOperatorSessionHint('0', USER_A), null)
  assert.equal(parseOperatorSessionHint('not-a-uuid:1', USER_A), null)
  assert.equal(parseOperatorSessionHint('x', USER_A), null)
})

test('forged operator flag cannot match session without user id', () => {
  assert.equal(parseOperatorSessionHint(':1', USER_A), null)
  assert.equal(parseOperatorSessionHint(`${USER_A}:2`, USER_A), null)
})