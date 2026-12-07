import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('overflow menus use anchored popover presentation', () => {
  const card = fs.readFileSync('components/card-overflow-menu.tsx', 'utf8')
  assert.match(card, /presentation="popover"/)
  const account = fs.readFileSync('components/profile-account-menu.tsx', 'utf8')
  assert.match(account, /presentation="popover"/)
})

test('shared menu row height and popover width', () => {
  const css = fs.readFileSync('app/globals.css', 'utf8')
  assert.match(css, /--margo-menu-row-h:\s*44px/)
  assert.match(css, /max-width:\s*220px/)
  const icons = fs.readFileSync('lib/margo-menu-action-icons.tsx', 'utf8')
  assert.match(icons, /margoMenuActionIcon/)
  const profileLyric = fs.readFileSync('components/profile-lyric-row.tsx', 'utf8')
  assert.match(profileLyric, /margoMenuActionIcon/)
})