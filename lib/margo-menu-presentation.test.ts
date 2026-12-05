import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('overflow menus use anchored popover presentation', () => {
  const card = fs.readFileSync('components/card-overflow-menu.tsx', 'utf8')
  assert.match(card, /presentation="popover"/)
  const account = fs.readFileSync('components/profile-account-menu.tsx', 'utf8')
  assert.match(account, /presentation="popover"/)
})