import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  hubHasUnreadFromCounts,
  hubNotificationsUnreadCount,
} from './notification-unread-count.ts'

test('hub notifications exclude read message rows', () => {
  const n = hubNotificationsUnreadCount([
    { readAt: null, type: 'message' },
    { readAt: null, type: 'founding_creator' },
    { readAt: '2026-01-01', type: 'founding_creator' },
  ])
  assert.equal(n, 1)
})

test('hub activity uses messages plus non-message notifications', () => {
  assert.equal(hubHasUnreadFromCounts(0, 1), true)
  assert.equal(hubHasUnreadFromCounts(1, 0), true)
  assert.equal(
    hubHasUnreadFromCounts(
      1,
      hubNotificationsUnreadCount([
        { readAt: 'x', type: 'message' },
        { readAt: 'x', type: 'founding_creator' },
      ]),
    ),
    true,
  )
})