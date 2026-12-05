import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile links row sits under bio with ordered icons and +N popover', () => {
  const page = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8')
  assert.match(page, /ProfileLinksRow/)
  assert.match(page, /margo-profile-block--links/)
  assert.doesNotMatch(page, /variant="header"/)
  const row = fs.readFileSync('components/profile-links-row.tsx', 'utf8')
  assert.match(row, /VISIBLE_MAX = 5/)
  assert.match(row, /spotify/)
  assert.match(row, /presentation="popover"/)
})