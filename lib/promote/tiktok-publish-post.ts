import type { TikTokCreatorInfo } from '@/lib/promote/tiktok-creator-info'
import {
  isTikTokPromoteAppAudited,
  pickTikTokPublishPrivacyLevel,
  type TikTokPrivacyLevel,
} from '@/lib/promote/tiktok-privacy'

/** TikTok Direct Post title / caption limit. */
export const TIKTOK_PUBLISH_TITLE_MAX = 2200

export type TikTokPublishPostDraft = {
  title: string
  privacyLevel: TikTokPrivacyLevel
  allowComment: boolean
  allowDuet: boolean
  allowStitch: boolean
  commercialDisclosure: boolean
  yourBrand: boolean
  brandedContent: boolean
  consentMusicUsage: boolean
  consentBrandedPolicy: boolean
}

export type TikTokPublishPostWire = {
  title: string
  privacyLevel: TikTokPrivacyLevel
  allowComment: boolean
  allowDuet: boolean
  allowStitch: boolean
  commercialDisclosure: boolean
  yourBrand: boolean
  brandedContent: boolean
  consentMusicUsage: boolean
  consentBrandedPolicy: boolean
}

export type TikTokResolvedPostInfo = {
  title: string
  privacy_level: TikTokPrivacyLevel
  disable_comment: boolean
  disable_duet: boolean
  disable_stitch: boolean
  brand_content_toggle: boolean
  brand_organic_toggle: boolean
}

export const TIKTOK_PRIVACY_LABELS: Record<TikTokPrivacyLevel, string> = {
  SELF_ONLY: 'Private (only me)',
  MUTUAL_FOLLOW_FRIENDS: 'Mutual follows',
  FOLLOWER_OF_CREATOR: 'Followers',
  PUBLIC_TO_EVERYONE: 'Public',
}

export function defaultTikTokPublishPostDraft(): TikTokPublishPostDraft {
  return {
    title: '',
    privacyLevel: 'SELF_ONLY',
    allowComment: false,
    allowDuet: false,
    allowStitch: false,
    commercialDisclosure: false,
    yourBrand: false,
    brandedContent: false,
    consentMusicUsage: false,
    consentBrandedPolicy: false,
  }
}

export function privacyOptionsForTikTokStudio(
  creator: TikTokCreatorInfo,
  clientAudited: boolean,
): { value: TikTokPrivacyLevel; label: string }[] {
  if (!clientAudited) {
    if (creator.privacyLevelOptions.includes('SELF_ONLY')) {
      return [{ value: 'SELF_ONLY', label: TIKTOK_PRIVACY_LABELS.SELF_ONLY }]
    }
    return []
  }
  return creator.privacyLevelOptions.map((value) => ({
    value,
    label: TIKTOK_PRIVACY_LABELS[value] ?? value,
  }))
}

export function brandedContentBlocksPrivate(privacy: TikTokPrivacyLevel): boolean {
  return privacy === 'SELF_ONLY'
}

function parsePrivacy(raw: unknown): TikTokPrivacyLevel | null {
  if (
    raw === 'PUBLIC_TO_EVERYONE'
    || raw === 'MUTUAL_FOLLOW_FRIENDS'
    || raw === 'FOLLOWER_OF_CREATOR'
    || raw === 'SELF_ONLY'
  ) {
    return raw
  }
  return null
}

export function parseTikTokPublishPostWire(raw: unknown): TikTokPublishPostWire | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const privacyLevel = parsePrivacy(o.privacyLevel)
  if (!privacyLevel) return null
  if (typeof o.title !== 'string') return null
  const bool = (key: string) => o[key] === true
  return {
    title: o.title,
    privacyLevel,
    allowComment: bool('allowComment'),
    allowDuet: bool('allowDuet'),
    allowStitch: bool('allowStitch'),
    commercialDisclosure: bool('commercialDisclosure'),
    yourBrand: bool('yourBrand'),
    brandedContent: bool('brandedContent'),
    consentMusicUsage: bool('consentMusicUsage'),
    consentBrandedPolicy: bool('consentBrandedPolicy'),
  }
}

export type TikTokPublishDraftValidation =
  | { ok: true; draft: TikTokPublishPostDraft }
  | { ok: false; errors: string[] }

export function validateTikTokPublishDraftForUi(
  draft: TikTokPublishPostDraft,
  creator: TikTokCreatorInfo | null,
  clientAudited: boolean,
  videoDurationSec: number | null,
): TikTokPublishDraftValidation {
  const errors: string[] = []
  const title = draft.title.trim()
  if (!title) errors.push('Add a title for TikTok.')
  else if (title.length > TIKTOK_PUBLISH_TITLE_MAX) {
    errors.push(`TikTok title must be ${TIKTOK_PUBLISH_TITLE_MAX} characters or fewer.`)
  }
  if (!creator) {
    errors.push('Connect TikTok in Settings, then try again.')
    return { ok: false, errors }
  }

  const privacyOptions = privacyOptionsForTikTokStudio(creator, clientAudited)
  if (privacyOptions.length === 0) {
    errors.push(
      'TikTok did not return privacy options for this account. Try again or check your TikTok account settings.',
    )
  } else if (!privacyOptions.some((p) => p.value === draft.privacyLevel)) {
    errors.push('Choose a privacy option TikTok allows for this account.')
  }

  if (draft.commercialDisclosure) {
    if (!draft.yourBrand && !draft.brandedContent) {
      errors.push('Select Your brand and/or Branded content when commercial disclosure is on.')
    }
    if (draft.brandedContent && brandedContentBlocksPrivate(draft.privacyLevel)) {
      errors.push('Branded content cannot be private. Choose a different privacy level.')
    }
  }

  if (!draft.consentMusicUsage) {
    errors.push('Confirm music usage before posting to TikTok.')
  }
  if (draft.brandedContent && !draft.consentBrandedPolicy) {
    errors.push('Confirm the Branded Content Policy before posting branded content.')
  }

  if (
    videoDurationSec != null
    && creator.maxVideoPostDurationSec != null
    && creator.maxVideoPostDurationSec > 0
    && videoDurationSec > creator.maxVideoPostDurationSec
  ) {
    errors.push(
      `This video is about ${Math.ceil(videoDurationSec)}s. TikTok allows up to ${creator.maxVideoPostDurationSec}s for this account.`,
    )
  }

  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, draft: { ...draft, title } }
}

export type TikTokPublishServerValidation =
  | { ok: true; postInfo: TikTokResolvedPostInfo }
  | { ok: false; error: string }

export function resolveTikTokPostInfoForApi(
  creator: TikTokCreatorInfo,
  wire: TikTokPublishPostWire,
  videoDurationSec: number,
): TikTokPublishServerValidation {
  const title = wire.title.trim()
  if (!title) return { ok: false, error: 'TikTok title is required.' }
  if (title.length > TIKTOK_PUBLISH_TITLE_MAX) {
    return { ok: false, error: `TikTok title exceeds ${TIKTOK_PUBLISH_TITLE_MAX} characters.` }
  }

  if (
    creator.maxVideoPostDurationSec != null
    && creator.maxVideoPostDurationSec > 0
    && videoDurationSec > creator.maxVideoPostDurationSec
  ) {
    return {
      ok: false,
      error: `Video length (${Math.ceil(videoDurationSec)}s) exceeds TikTok limit (${creator.maxVideoPostDurationSec}s) for this account.`,
    }
  }

  const audited = isTikTokPromoteAppAudited()
  const privacyLevel = pickTikTokPublishPrivacyLevel(
    creator.privacyLevelOptions,
    wire.privacyLevel,
  )
  if (!audited && privacyLevel !== 'SELF_ONLY') {
    return {
      ok: false,
      error: 'Posts go to your TikTok as private. Open TikTok to make a post public.',
    }
  }
  if (!creator.privacyLevelOptions.includes(privacyLevel)) {
    return { ok: false, error: 'TikTok privacy choice is not allowed for this account.' }
  }

  if (!wire.consentMusicUsage) {
    return { ok: false, error: 'Music usage confirmation is required for TikTok.' }
  }

  if (wire.commercialDisclosure) {
    if (!wire.yourBrand && !wire.brandedContent) {
      return { ok: false, error: 'Commercial disclosure requires Your brand and/or Branded content.' }
    }
    if (wire.brandedContent && privacyLevel === 'SELF_ONLY') {
      return { ok: false, error: 'Branded content cannot be posted with private visibility.' }
    }
    if (wire.brandedContent && !wire.consentBrandedPolicy) {
      return { ok: false, error: 'Branded content requires confirmation of TikTok Branded Content Policy.' }
    }
  } else if (wire.yourBrand || wire.brandedContent) {
    return { ok: false, error: 'Turn on commercial content disclosure to use brand toggles.' }
  }

  const disable_comment = creator.commentDisabled || !wire.allowComment
  const disable_duet = creator.duetDisabled || !wire.allowDuet
  const disable_stitch = creator.stitchDisabled || !wire.allowStitch

  return {
    ok: true,
    postInfo: {
      title,
      privacy_level: privacyLevel,
      disable_comment,
      disable_duet,
      disable_stitch,
      brand_content_toggle: wire.commercialDisclosure && wire.brandedContent,
      brand_organic_toggle: wire.commercialDisclosure && wire.yourBrand,
    },
  }
}

/** User-authored TikTok caption only (no Margo promotional suffix). */
export function tikTokUserPublishTitle(title: string): string {
  return title.trim().slice(0, TIKTOK_PUBLISH_TITLE_MAX)
}