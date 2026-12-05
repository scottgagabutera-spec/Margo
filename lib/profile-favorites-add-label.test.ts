import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('favorites plus tile shows Add label under circle', () => {
  const src = fs.readFileSync('components/profile-favorite-artists-row.tsx', 'utf8')
  assert.match(src, /margo-profile-favorites__plus-label/)
  assert.match(src, /margo-profile-favorites__plus-label[\s\S]*\bAdd\b/)
})