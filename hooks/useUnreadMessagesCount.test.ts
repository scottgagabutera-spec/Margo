import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('unread badge hook does not open its own Realtime channel', () => {
  const hook = fs.readFileSync('hooks/useUnreadMessagesCount.ts', 'utf8')
  assert.doesNotMatch(hook, /\.channel\(/)
  assert.doesNotMatch(hook, /postgres_changes/)
  assert.match(hook, /badgeUnreadCount/)
})

test('unread RPC uses auth.uid() signature without p_user_id', () => {
  const src = fs.readFileSync('hooks/useMessaging.tsx', 'utf8')
  assert.match(src, /rpc\('unread_messages_count'\)/)
  assert.doesNotMatch(src, /p_user_id/)
})

test('only MessagingProvider subscribes to messages realtime', () => {
  const src = fs.readFileSync('hooks/useMessaging.tsx', 'utf8')
  const channels = [...src.matchAll(/\.channel\(`([^`]+)`\)/g)].map((m) => m[1])
  assert.equal(channels.filter((n) => n.startsWith('messages:')).length, 1)
  assert.equal(channels.filter((n) => n.startsWith('unread-count:')).length, 0)
})