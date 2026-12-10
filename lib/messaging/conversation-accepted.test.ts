import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { isConversationAccepted } from './conversation-accepted.ts'
import { buildBrandPartnerIdSet } from './brand-partner-ids.ts'
import { OFFICIAL_MESSAGING_SENDER_PROFILE_IDS } from './official-sender-profile-ids.ts'

describe('isConversationAccepted', () => {
  test('official brand sender is inbox without follow or reply', () => {
    assert.equal(isConversationAccepted(false, false, 'trymargo'), true)
    assert.equal(isConversationAccepted(false, false, 'margo'), true)
  })

  test('official sender lands in inbox when profile row is missing (fixed sender ids)', () => {
    const viewerId = 'member-uuid'
    const brandId = OFFICIAL_MESSAGING_SENDER_PROFILE_IDS[0]!
    const brandIds = buildBrandPartnerIdSet(null, [], viewerId)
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