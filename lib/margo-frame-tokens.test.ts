import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('profile frame tokens wired in globals and profile actions', () => {
  const css = fs.readFileSync('app/globals.css', 'utf8')
  assert.match(css, /--margo-frame-border/)
  assert.match(css, /--margo-frame-fill/)
  const surface = fs.readFileSync('app/profile/profile-surface.css', 'utf8')
  assert.match(surface, /var\(--margo-frame-border\)/)
  assert.match(surface, /var\(--margo-frame-fill\)/)
})