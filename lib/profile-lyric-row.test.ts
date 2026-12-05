import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile lyric row uses unchanged FeedIconMore overflow glyph', () => {
  const src = fs.readFileSync('components/profile-lyric-row.tsx', 'utf8')
  assert.match(src, /FeedIconMore/)
  assert.match(src, /size=\{20\}/)
})