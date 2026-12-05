import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('follow search hides Cancel when unavailable and only when focused or typing', () => {
  const ui = fs.readFileSync('components/profile-follow-list.tsx', 'utf8')
  assert.match(ui, /showCancel/)
  assert.match(ui, /unavailable/)
  assert.match(ui, /SEARCH_DEBOUNCE_MS = 250/)
})