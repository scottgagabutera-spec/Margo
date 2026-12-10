import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildBrandPartnerIdSet } from './brand-partner-ids.ts'
import { FOUNDING_CREATOR_MESSAGES } from '../founding-creators/messages.ts'
import { OFFICIAL_MESSAGING_SENDER_PROFILE_IDS } from './official-sender-profile-ids.ts'

test('buildBrandPartnerIdSet is fixed official ids only (ignores profile username)', () => {
  const ids = buildBrandPartnerIdSet(
    [{ id: 'a1', username: 'trymargo' }],
    [],
    'viewer',
  )
  assert.equal(ids.has('a1'), false)
  for (const officialId of OFFICIAL_MESSAGING_SENDER_PROFILE_IDS) {
    assert.equal(ids.has(officialId), true)
  }
})

test('buildBrandPartnerIdSet includes official ids without profile row', () => {
  const ids = buildBrandPartnerIdSet([], [], 'viewer-1')
  for (const officialId of OFFICIAL_MESSAGING_SENDER_PROFILE_IDS) {
    assert.equal(ids.has(officialId), true)
  }
})

test('buildBrandPartnerIdSet does not treat welcome body from ordinary sender as official', () => {
  const ids = buildBrandPartnerIdSet(
    [],
    [
      {
        sender_id: 'random-user',
        recipient_id: 'viewer-1',
        body: FOUNDING_CREATOR_MESSAGES.welcome,
      },
    ],
    'viewer-1',
  )
  assert.equal(ids.has('random-user'), false)
  assert.ok(OFFICIAL_MESSAGING_SENDER_PROFILE_IDS.length > 0)
  assert.equal(ids.has(OFFICIAL_MESSAGING_SENDER_PROFILE_IDS[0]!), true)
})

test('buildBrandPartnerIdSet ignores non-welcome outbound from viewer', () => {
  const ids = buildBrandPartnerIdSet(
    [],
    [
      {
        sender_id: 'viewer-1',
        recipient_id: 'stranger',
        body: FOUNDING_CREATOR_MESSAGES.welcome,
      },
    ],
    'viewer-1',
  )
  assert.equal(ids.has('viewer-1'), false)
})