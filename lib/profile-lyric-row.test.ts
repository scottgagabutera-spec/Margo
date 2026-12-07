import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile lyric row uses shared CardOverflowMenu (MoreIcon trigger)', () => {
  const src = fs.readFileSync('components/profile-lyric-row.tsx', 'utf8')
  assert.match(src, /CardOverflowMenu/)
  const overflow = fs.readFileSync('components/card-overflow-menu.tsx', 'utf8')
  assert.match(overflow, /MoreIcon/)
})