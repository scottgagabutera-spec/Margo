import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import path from 'node:path'
import type { TikTokCreatorInfo } from './tiktok-creator-info.ts'
import {
  defaultTikTokPublishPostDraft,
  resolveTikTokPostInfoForApi,
  tikTokUserPublishTitle,
  validateTikTokPublishDraftForUi,
} from './tiktok-publish-post.ts'

const baseCreator: TikTokCreatorInfo = {
  creatorUsername: 'artist',
  creatorNickname: 'Artist',
  creatorAvatarUrl: null,
  privacyLevelOptions: ['SELF_ONLY', 'PUBLIC_TO_EVERYONE'],
  commentDisabled: false,
  duetDisabled: true,
  stitchDisabled: false,
  maxVideoPostDurationSec: 60,
}

test('privacy from creator options only', () => {
  const draft = {
    ...defaultTikTokPublishPostDraft(),
    title: 'Hello',
    consentMusicUsage: true,
    privacyLevel: 'PUBLIC_TO_EVERYONE' as const,
  }
  const unaudited = validateTikTokPublishDraftForUi(draft, baseCreator, false, 30)
  assert.equal(unaudited.ok, false)
  const fixed = { ...draft, privacyLevel: 'SELF_ONLY' as const }
  const ok = validateTikTokPublishDraftForUi(fixed, baseCreator, false, 30)
  assert.equal(ok.ok, true)
})

test('commercial branded cannot be private on server', () => {
  const wire = {
    title: 'Promo line',
    privacyLevel: 'SELF_ONLY' as const,
    allowComment: false,
    allowDuet: false,
    allowStitch: false,
    commercialDisclosure: true,
    yourBrand: false,
    brandedContent: true,
    consentMusicUsage: true,
    consentBrandedPolicy: true,
  }
  const result = resolveTikTokPostInfoForApi(baseCreator, wire, 20)
  assert.equal(result.ok, false)
  if (!result.ok) {
    assert.match(result.error, /private/i)
  }
})

test('consent required for music and branded content', () => {
  const wire = {
    title: 'Song moment',
    privacyLevel: 'PUBLIC_TO_EVERYONE' as const,
    allowComment: false,
    allowDuet: false,
    allowStitch: false,
    commercialDisclosure: true,
    yourBrand: true,
    brandedContent: true,
    consentMusicUsage: true,
    consentBrandedPolicy: false,
  }
  const prev = process.env.TIKTOK_PROMOTE_APP_AUDITED
  process.env.TIKTOK_PROMOTE_APP_AUDITED = 'true'
  const result = resolveTikTokPostInfoForApi(baseCreator, wire, 20)
  if (prev === undefined) delete process.env.TIKTOK_PROMOTE_APP_AUDITED
  else process.env.TIKTOK_PROMOTE_APP_AUDITED = prev
  assert.equal(result.ok, false)
  if (!result.ok) {
    assert.match(result.error, /Branded Content Policy/i)
  }
})

test('duration cap enforced', () => {
  const draft = {
    ...defaultTikTokPublishPostDraft(),
    title: 'Long clip',
    consentMusicUsage: true,
    privacyLevel: 'SELF_ONLY' as const,
  }
  const result = validateTikTokPublishDraftForUi(draft, baseCreator, false, 120)
  assert.equal(result.ok, false)
  if (!result.ok) {
    assert.match(result.errors.join(' '), /60s/)
  }
})

test('user TikTok title has no Via Margo promo suffix', () => {
  const title = tikTokUserPublishTitle('Just the lyric line')
  assert.doesNotMatch(title, /Via Margo/i)
  assert.doesNotMatch(title, /trymargo/i)
  const publishSrc = fs.readFileSync(
    path.join(process.cwd(), 'lib/promote/publish-to-platform.ts'),
    'utf8',
  )
  assert.doesNotMatch(publishSrc, /buildTikTokPromoteCaption/)
})