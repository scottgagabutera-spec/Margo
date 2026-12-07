import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('signature owner menu uses in-place CardOverflowMenu', () => {
  const page = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8')
  assert.match(page, /CardOverflowMenu/)
  assert.match(page, /margo-in-place-menu-host/)
  assert.match(page, /signatureRemoveConfirmOpen/)
  assert.doesNotMatch(page, /MargoActionSheet/)
  assert.match(page, /margoMenuActionIcon/)
})