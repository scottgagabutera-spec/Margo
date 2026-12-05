import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('follow list uses giants-style header tabs and centered handle', () => {
  const src = fs.readFileSync('components/profile-follow-list.tsx', 'utf8')
  assert.match(src, /margo-profile-follow-list__tabs/)
  assert.match(src, /Followers/)
  assert.match(src, /Following/)
  assert.match(src, /margo-profile-follow-list__center/)
})