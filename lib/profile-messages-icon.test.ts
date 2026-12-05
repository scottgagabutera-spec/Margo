import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile surface action bar uses ProfileMessagesIcon not hub MessagesIcon', () => {
  const bar = fs.readFileSync('components/profile-surface-action-bar.tsx', 'utf8')
  assert.match(bar, /ProfileMessagesIcon/)
  assert.doesNotMatch(bar, /\bMessagesIcon\b/)
})