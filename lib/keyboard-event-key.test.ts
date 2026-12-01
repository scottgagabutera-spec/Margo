import assert from 'node:assert/strict'
import test from 'node:test'
import { keyboardEventKey } from './keyboard-event-key.ts'

test('keyboardEventKey uses key when present', () => {
  assert.equal(keyboardEventKey({ key: 'B', code: 'KeyB' } as KeyboardEvent), 'b')
})

test('keyboardEventKey falls back to code when key missing (Safari autofill)', () => {
  assert.equal(keyboardEventKey({ key: undefined, code: 'KeyG' } as KeyboardEvent), 'keyg')
})

test('keyboardEventKey returns empty for unusable events', () => {
  assert.equal(keyboardEventKey({} as KeyboardEvent), '')
})