import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { foundingCreatorNotificationHref } from './founding-creator-notification-href.ts'

describe('foundingCreatorNotificationHref', () => {
  test('opens the signed-in member profile', () => {
    assert.equal(foundingCreatorNotificationHref('jamie'), '/profile/jamie')
  })

  test('falls back to feed without viewer username', () => {
    assert.equal(foundingCreatorNotificationHref(null), '/feed')
  })
})