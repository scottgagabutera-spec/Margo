import assert from 'node:assert/strict'
import test from 'node:test'
import { formatUnreadBadgeCount } from './unread-badge-format.ts'

test('unread badge formatting', () => {
  assert.equal(formatUnreadBadgeCount(0), '')
  assert.equal(formatUnreadBadgeCount(3), '3')
  assert.equal(formatUnreadBadgeCount(24), '24')
  assert.equal(formatUnreadBadgeCount(100), '99+')
})