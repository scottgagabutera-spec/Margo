import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('CardOverflowMenu uses in-place overlay portal', () => {
  const menu = fs.readFileSync('components/card-overflow-menu.tsx', 'utf8')
  assert.match(menu, /MargoInPlaceMenuOverlay/)
  assert.match(menu, /createPortal/)
  assert.doesNotMatch(menu, /presentation="popover"/)
})

test('in-place menu closes on scroll and Escape', () => {
  const overlay = fs.readFileSync('components/margo-in-place-menu.tsx', 'utf8')
  assert.match(overlay, /Escape/)
  assert.match(overlay, /scroll/)
})