import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyReadAtToNotifications,
  clearSucceededMarkIds,
  mergeFailedMarkIds,
  revertReadAtForIds,
  snapshotReadAt,
  unreadNotificationIdsForUser,
} from './read-state.ts'

describe('notification read-state', () => {
  const rows = [
    { id: 'a', recipientId: 'u1', readAt: null as string | null },
    { id: 'b', recipientId: 'u1', readAt: '2026-01-01T00:00:00.000Z' },
    { id: 'c', recipientId: 'u2', readAt: null },
  ]

  test('unreadNotificationIdsForUser scopes to recipient and unread only', () => {
    assert.deepEqual(unreadNotificationIdsForUser(rows, ['a', 'b', 'c'], 'u1'), ['a'])
    assert.deepEqual(unreadNotificationIdsForUser(rows, ['c'], 'u1'), [])
    assert.deepEqual(unreadNotificationIdsForUser(rows, ['a', 'a'], 'u1'), ['a'])
  })

  test('optimistic apply and rollback restore read_at', () => {
    const now = '2026-06-01T12:00:00.000Z'
    const snap = snapshotReadAt(rows, ['a'])
    const optimistic = applyReadAtToNotifications(rows, ['a'], now)
    assert.equal(optimistic[0]?.readAt, now)
    const rolled = revertReadAtForIds(optimistic, ['a'], snap)
    assert.equal(rolled[0]?.readAt, null)
  })

  test('failed-mark queues merge and clear on success', () => {
    assert.deepEqual(mergeFailedMarkIds(['x'], ['y', 'x']), ['x', 'y'])
    assert.deepEqual(clearSucceededMarkIds(['x', 'y', 'z'], ['y']), ['x', 'z'])
  })
})