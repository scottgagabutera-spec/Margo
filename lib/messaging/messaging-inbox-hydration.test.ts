import assert from 'node:assert/strict'
import { test } from 'node:test'
import { officialMessagingPartnerConversation } from './official-sender-partner.ts'
import { OFFICIAL_MESSAGING_SENDER_PROFILE_IDS } from './official-sender-profile-ids.ts'

test('official partner fallback supplies trymargo identity when profile batch is empty', () => {
  const id = OFFICIAL_MESSAGING_SENDER_PROFILE_IDS[0]!
  const seed = officialMessagingPartnerConversation(id)
  assert.ok(seed)
  assert.equal(seed!.username, 'trymargo')
  assert.equal(seed!.displayName, 'Margo')
})

test('non-official ids do not receive brand fallback', () => {
  assert.equal(officialMessagingPartnerConversation('random-user'), null)
})