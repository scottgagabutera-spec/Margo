import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { PROFILE_BRAND } from './profile-surface-tokens.ts'

test('brand doc documents section title and button tokens from code', () => {
  const doc = fs.readFileSync('docs/brand-system.md', 'utf8')
  assert.match(doc, /14px/)
  assert.match(doc, /0\.875rem/)
  assert.match(doc, /13px/)
  assert.match(doc, /36px/)
  assert.match(doc, /PROFILE_BRAND/)
  assert.equal(PROFILE_BRAND.sectionTitle.fontSizePx, 14)
  assert.equal(PROFILE_BRAND.sectionTitle.fontWeight, 600)
  assert.equal(PROFILE_BRAND.sectionTitle.marginBottomPx, 6)
  assert.equal(PROFILE_BRAND.button.heightPx, 36)
  assert.equal(PROFILE_BRAND.button.fontSizePx, 13)
  const css = fs.readFileSync('app/profile/profile-surface.css', 'utf8')
  assert.match(css, /\.margo-profile-surface-section-title[\s\S]*font-size:\s*var\(--profile-type-body\)/)
  assert.match(css, /\.margo-profile-surface-section-title[\s\S]*font-weight:\s*600/)
  assert.match(css, /\.margo-profile-surface-section-title[\s\S]*margin:\s*0 0 var\(--profile-section-title-gap\)/)
})