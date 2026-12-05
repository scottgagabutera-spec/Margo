import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile stats use four equal grid columns in surface CSS', () => {
  const css = fs.readFileSync('app/profile/profile-surface.css', 'utf8')
  assert.match(css, /\.margo-profile-flow-root \.margo-profile-stats[\s\S]*grid-template-columns:\s*repeat\(4,\s*1fr\)/)
})