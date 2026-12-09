import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildBrandPartnerIdSet } from './brand-partner-ids.ts'
import { FOUNDING_CREATOR_MESSAGES } from '../founding-creators/messages.ts'

test('buildBrandPartnerIdSet uses profile username when loaded', () => {
  const ids = buildBrandPartnerIdSet(
    [{ id: 'a1', username: 'trymargo' }],
    [],
    'viewer',
  )
  assert.equal(ids.has('a1'), true)
})

test('buildBrandPartnerIdSet infers sender from founding welcome when profiles missing', () => {
  const ids = buildBrandPartnerIdSet(
    [],
    [
      {
        sender_id: 'brand-9',
        recipient_id: 'viewer-1',
        body: FOUNDING_CREATOR_MESSAGES.welcome,
      },
    ],
    'viewer-1',
  )
  assert.equal(ids.has('brand-9'), true)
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
  assert.equal(ids.size, 0)
})