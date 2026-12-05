import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('follow list client requests 30 per page not hard 80', () => {
  const src = fs.readFileSync('lib/profile-follow-list.ts', 'utf8')
  assert.doesNotMatch(src, /p_limit:\s*80/)
  assert.match(src, /FOLLOW_PAGE_SIZE\s*=\s*30/)
})