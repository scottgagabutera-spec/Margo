import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('signature owner menu uses popover not MargoActionSheet', () => {
  const page = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8')
  assert.match(page, /presentation="popover"/)
  assert.match(page, /signatureRemoveConfirmOpen/)
  assert.doesNotMatch(page, /MargoActionSheet/)
  assert.match(page, /margoMenuActionIcon/)
})