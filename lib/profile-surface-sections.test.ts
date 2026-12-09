import assert from 'node:assert/strict'
import test from 'node:test'
import { shouldShowProfileSurfaceSection } from './profile-surface-sections.ts'

test('visitor hides empty favorites', () => {
  assert.equal(
    shouldShowProfileSurfaceSection('favorites', { isOwnProfile: false, hasContent: false }),
    false,
  )
})

test('owner always shows favorites surface', () => {
  assert.equal(
    shouldShowProfileSurfaceSection('favorites', { isOwnProfile: true, hasContent: false }),
    true,
  )
})

test('visitor sees memories while loading', () => {
  assert.equal(
    shouldShowProfileSurfaceSection('memories', {
      isOwnProfile: false,
      hasContent: false,
      loading: true,
    }),
    true,
  )
})

test('visitor reserves memories when stat count is known above zero', () => {
  assert.equal(
    shouldShowProfileSurfaceSection('memories', {
      isOwnProfile: false,
      hasContent: false,
      loading: false,
      reserveForCount: 2,
    }),
    true,
  )
})