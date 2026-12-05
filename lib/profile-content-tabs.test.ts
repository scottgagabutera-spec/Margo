import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile content tabs omit Private tab', () => {
  const page = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8')
  assert.doesNotMatch(page, /label:\s*'Private'/)
  assert.match(page, /label:\s*'Lyrics'/)
  assert.match(page, /label:\s*'Lyric Backs'/)
})