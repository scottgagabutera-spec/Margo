import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { isConversationAccepted } from './conversation-accepted.ts'

describe('isConversationAccepted', () => {
  test('official brand sender is inbox without follow or reply', () => {
    assert.equal(isConversationAccepted(false, false, 'trymargo'), true)
    assert.equal(isConversationAccepted(false, false, 'margo'), true)
  })

  test('ordinary accounts stay in requests until mutual or reply', () => {
    assert.equal(isConversationAccepted(false, false, 'stranger'), false)
    assert.equal(isConversationAccepted(true, false, 'stranger'), true)
    assert.equal(isConversationAccepted(false, true, 'stranger'), true)
  })
})