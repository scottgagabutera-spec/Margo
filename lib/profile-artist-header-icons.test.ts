import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
test('artist header shows at most four social icons at 24px without overflow menu', () => {
  const src = fs.readFileSync('components/profile-artist-links.tsx', 'utf8')
  assert.match(src, /HEADER_ICON_MAX = 4/)
  assert.match(src, /size=\{24\}/)
  assert.doesNotMatch(src, /margo-profile-artist-header-icons__more/)
})

test('exports helper to list artist links hidden beyond four', () => {
  const src = fs.readFileSync('components/profile-artist-links.tsx', 'utf8')
  assert.match(src, /profileArtistHeaderOverflowKeys/)
})