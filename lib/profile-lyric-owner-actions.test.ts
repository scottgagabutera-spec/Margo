import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile lyric row supports make private, make public, delete confirm', () => {
  const src = fs.readFileSync('components/profile-lyric-row.tsx', 'utf8')
  assert.match(src, /Make private|Make public/)
  assert.match(src, /tone:\s*'destructive'[\s\S]*Delete/)
  assert.match(src, /CardOverflowMenu/)
  assert.match(src, /margoMenuActionIcon/)
  assert.match(src, /DeleteMomentDialog/)
})

test('delete confirmation uses centered MargoDeleteConfirmDialog', () => {
  const del = fs.readFileSync('components/delete-moment-dialog.tsx', 'utf8')
  assert.match(del, /MargoDeleteConfirmDialog/)
  assert.match(del, /removed from your profile and the feed/)
  assert.doesNotMatch(del, /MargoMenuSheet/)
})