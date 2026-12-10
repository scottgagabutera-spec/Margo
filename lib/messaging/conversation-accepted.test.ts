import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { isConversationAccepted } from './conversation-accepted.ts'
import { buildBrandPartnerIdSet } from './brand-partner-ids.ts'
import { FOUNDING_CREATOR_MESSAGES } from '../founding-creators/messages.ts'
import { OFFICIAL_MESSAGING_SENDER_PROFILE_IDS } from './official-sender-profile-ids.ts'

describe('isConversationAccepted', () => {
  test('lookalike username without official id stays in requests', () => {
    const brandIds = buildBrandPartnerIdSet([], [], 'viewer')
    assert.equal(isConversationAccepted(false, false, 'trymargo', 'fake-user-id', brandIds), false)
    assert.equal(isConversationAccepted(false, false, 'margo', 'another-fake-id', brandIds), false)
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

  test('welcome text alone does not accept conversation (spoofed ordinary sender)', () => {
    const viewerId = 'member-uuid'
    const spoofId = 'random-user'
    const brandIds = buildBrandPartnerIdSet(
      [],
      [
        {
          sender_id: spoofId,
          recipient_id: viewerId,
          body: FOUNDING_CREATOR_MESSAGES.welcome,
        },
      ],
      viewerId,
    )
    assert.equal(
      isConversationAccepted(false, false, 'trymargo', spoofId, brandIds),
      false,
    )
  })

  test('ordinary accounts stay in requests until mutual or reply', () => {
    assert.equal(isConversationAccepted(false, false, 'stranger'), false)
    assert.equal(isConversationAccepted(true, false, 'stranger'), true)
    assert.equal(isConversationAccepted(false, true, 'stranger'), true)
  })
})