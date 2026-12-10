import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { foundingCreatorNotificationHref } from './founding-creator-notification-href.ts'

describe('foundingCreatorNotificationHref', () => {
  test('opens official Margo thread in Messages', () => {
    assert.equal(foundingCreatorNotificationHref(), '/messages/trymargo')
  })

  test('preserves message_id for deep link', () => {
    const id = '5c6eace0-c263-40e8-a4f0-128b4b8a8f3b'
    assert.equal(
      foundingCreatorNotificationHref({ messageId: id }),
      `/messages/trymargo?mid=${encodeURIComponent(id)}`,
    )
  })
})

test('deep link does not use member profile path', () => {
  const href = foundingCreatorNotificationHref({ messageId: 'x' })
  assert.equal(href.startsWith('/messages/'), true)
  assert.equal(href.includes('/profile/'), false)
})