import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isTikTokPromoteAppAudited,
  pickTikTokPublishPrivacyLevel,
  resolveTikTokPromotePrivacyPreference,
} from './tiktok-privacy.ts'

test('unaudited app always prefers SELF_ONLY', () => {
  const prev = process.env.TIKTOK_PROMOTE_APP_AUDITED
  const prevPriv = process.env.TIKTOK_PROMOTE_PRIVACY_LEVEL
  delete process.env.TIKTOK_PROMOTE_APP_AUDITED
  delete process.env.TIKTOK_PROMOTE_PRIVACY_LEVEL
  assert.equal(resolveTikTokPromotePrivacyPreference(), 'SELF_ONLY')
  assert.equal(
    pickTikTokPublishPrivacyLevel(['PUBLIC_TO_EVERYONE', 'SELF_ONLY'], 'PUBLIC_TO_EVERYONE'),
    'SELF_ONLY',
  )
  if (prev !== undefined) process.env.TIKTOK_PROMOTE_APP_AUDITED = prev
  if (prevPriv !== undefined) process.env.TIKTOK_PROMOTE_PRIVACY_LEVEL = prevPriv
})

test('audited flag reads from env', () => {
  const prev = process.env.TIKTOK_PROMOTE_APP_AUDITED
  process.env.TIKTOK_PROMOTE_APP_AUDITED = 'true'
  assert.equal(isTikTokPromoteAppAudited(), true)
  if (prev === undefined) delete process.env.TIKTOK_PROMOTE_APP_AUDITED
  else process.env.TIKTOK_PROMOTE_APP_AUDITED = prev
})