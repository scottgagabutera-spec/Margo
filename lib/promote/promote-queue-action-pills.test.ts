import assert from 'node:assert/strict'
import { test } from 'node:test'
import { derivePromoteActionPills } from './promote-queue-action-pills.ts'

test('publish pill stays disabled before approval', () => {
  const slots = derivePromoteActionPills({
    status: 'pending_review',
    busy: null,
    publishFailed: false,
    selectedPlatforms: ['youtube'],
    targets: [],
  })
  assert.equal(slots.approve, 'approve')
  assert.equal(slots.publish, 'disabled')
})

test('approved slot locks after approval', () => {
  const slots = derivePromoteActionPills({
    status: 'approved',
    busy: null,
    publishFailed: false,
    selectedPlatforms: ['youtube'],
    targets: [],
  })
  assert.equal(slots.approve, 'approved')
  assert.equal(slots.publish, 'publish')
})

test('publish failure shows retry slot', () => {
  const slots = derivePromoteActionPills({
    status: 'approved',
    busy: null,
    publishFailed: true,
    selectedPlatforms: ['youtube'],
    targets: [],
  })
  assert.equal(slots.publish, 'retry')
})