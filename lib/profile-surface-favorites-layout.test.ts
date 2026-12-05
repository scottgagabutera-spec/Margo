import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('favorites carousel is a horizontal nowrap row in surface CSS', () => {
  const css = fs.readFileSync('app/profile/profile-surface.css', 'utf8')
  assert.match(
    css,
    /\.margo-profile-flow-root \.margo-profile-favorites__carousel[\s\S]*flex-wrap:\s*nowrap/,
  )
  assert.match(css, /\.margo-profile-favorites__chip[\s\S]*border-radius:\s*999px/)
})