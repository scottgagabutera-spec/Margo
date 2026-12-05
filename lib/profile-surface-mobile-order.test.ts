import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('mobile profile block order: memories before favorites', () => {
  const css = fs.readFileSync('app/profile/profile-surface.css', 'utf8')
  const memories = css.match(/margo-profile-block--memories\s*\{\s*order:\s*(\d+)/)?.[1]
  const favorites = css.match(/margo-profile-block--favorites\s*\{\s*order:\s*(\d+)/)?.[1]
  assert.ok(memories && favorites, 'order rules present')
  assert.ok(Number(memories) < Number(favorites), 'memories must sort before favorites')
})