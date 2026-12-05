import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('following opens unfollow confirmation sheet before delete', () => {
  const page = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8')
  assert.match(page, /unfollowSheetOpen/)
  assert.match(page, /followStatus === 'accepted'[\s\S]*setUnfollowSheetOpen\(true\)/)
})