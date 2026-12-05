import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('confirm dialogs block dismiss and show spinner while primaryBusy', () => {
  const sheet = fs.readFileSync('components/margo-menu-sheet.tsx', 'utf8')
  assert.match(sheet, /confirmBusy/)
  assert.match(sheet, /MargoInlineSpinner/)
  assert.match(sheet, /disabled=\{!!confirmBusy\}/)
  const del = fs.readFileSync('components/delete-moment-dialog.tsx', 'utf8')
  assert.match(del, /primaryBusy=\{deleting\}/)
})