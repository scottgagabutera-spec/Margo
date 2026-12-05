import assert from 'node:assert/strict'
import test from 'node:test'
import { partnerUnreadForProfileUsername } from './profile-partner-unread.ts'

test('partnerUnreadForProfileUsername ignores rows with missing otherUser', () => {
  const n = partnerUnreadForProfileUsername(
    [{ otherUser: null, unreadCount: 3 } as { otherUser: null; unreadCount: number }],
    'alice',
  )
  assert.equal(n, 0)
})

test('partnerUnreadForProfileUsername matches partner username', () => {
  const n = partnerUnreadForProfileUsername(
    [{ otherUser: { username: 'alice' }, unreadCount: 2 }],
    'alice',
  )
  assert.equal(n, 2)
})