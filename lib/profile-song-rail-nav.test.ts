import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile mobile song rail uses catalog card link not preview sheet', () => {
  const page = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8')
  const rail = page.slice(page.indexOf('margo-profile-songs-preview--mobile'))
  assert.match(rail, /<SongCatalogCard song=\{cardData\} \/>/)
  assert.doesNotMatch(rail.slice(0, 1200), /setPreviewSong/)
})