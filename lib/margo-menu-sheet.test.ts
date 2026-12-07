import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('shared menu sheet tokens in globals and component', () => {
  const css = fs.readFileSync('app/globals.css', 'utf8')
  assert.match(css, /--margo-menu-scrim/)
  assert.match(css, /--margo-menu-row-h:\s*44px/)
  assert.match(css, /\.margo-menu-sheet__row--destructive/)
  const cmp = fs.readFileSync('components/margo-menu-sheet.tsx', 'utf8')
  assert.match(cmp, /aria-modal/)
  assert.match(cmp, /Escape/)
})