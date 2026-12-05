import assert from 'node:assert/strict'
import test from 'node:test'
import { shouldShowProfileVisitorSkeleton } from './profile-visitor-paint.ts'

test('visitor profile skeleton until profile row or not-found', () => {
  assert.equal(shouldShowProfileVisitorSkeleton(null, false), true)
  assert.equal(shouldShowProfileVisitorSkeleton({ id: '1' }, false), false)
  assert.equal(shouldShowProfileVisitorSkeleton(null, true), false)
})