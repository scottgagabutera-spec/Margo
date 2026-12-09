import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { FOUNDING_CREATOR_MESSAGES } from '../founding-creators/messages.ts'
import { isConversationAccepted } from './conversation-accepted.ts'
import { buildBrandPartnerIdSet } from './brand-partner-ids.ts'

describe('isConversationAccepted', () => {
  test('official brand sender is inbox without follow or reply', () => {
    assert.equal(isConversationAccepted(false, false, 'trymargo'), true)
    assert.equal(isConversationAccepted(false, false, 'margo'), true)
  })

  test('founding welcome lands in inbox when profile row is missing (real list shape)', () => {
    const viewerId = 'member-uuid'
    const brandId = 'trymargo-uuid'
    const brandIds = buildBrandPartnerIdSet(
      null,
      [
        {
          sender_id: brandId,
          recipient_id: viewerId,
          body: FOUNDING_CREATOR_MESSAGES.welcome,
        },
      ],
      viewerId,
    )
    assert.equal(
      isConversationAccepted(false, false, undefined, brandId, brandIds),
      true,
    )
    assert.equal(
      isConversationAccepted(false, false, 'unknown', brandId, brandIds),
      true,
    )
  })

  test('ordinary accounts stay in requests until mutual or reply', () => {
    assert.equal(isConversationAccepted(false, false, 'stranger'), false)
    assert.equal(isConversationAccepted(true, false, 'stranger'), true)
    assert.equal(isConversationAccepted(false, true, 'stranger'), true)
  })
})