import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile song rails use catalog card without preview sheet or overflow chrome', () => {
  const page = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8')
  assert.match(page, /profileRail/)
  assert.doesNotMatch(page, /setPreviewSong/)
  assert.doesNotMatch(page, /SongPreviewSheet/)
  const card = fs.readFileSync('components/song-catalog-card.tsx', 'utf8')
  assert.match(card, /profileRail/)
})