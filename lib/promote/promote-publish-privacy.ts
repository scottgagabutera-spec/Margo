import {
  isTikTokPromoteAppAudited,
  type TikTokPrivacyLevel,
} from './tiktok-privacy.ts'
import { YOUTUBE_PROMOTE_DEFAULT_PRIVACY } from './youtube-promote-privacy.ts'

export type YouTubePublishPrivacy = 'public' | 'unlisted' | 'private'

export const YOUTUBE_PUBLISH_PRIVACY_DEFAULT: YouTubePublishPrivacy = YOUTUBE_PROMOTE_DEFAULT_PRIVACY

export const YOUTUBE_PUBLISH_PRIVACY_OPTIONS: { value: YouTubePublishPrivacy; label: string }[] = [
  { value: 'public', label: 'Public' },
  { value: 'unlisted', label: 'Unlisted' },
  { value: 'private', label: 'Private' },
]

export const TIKTOK_PUBLISH_PRIVACY_DEFAULT: TikTokPrivacyLevel = 'SELF_ONLY'

const TIKTOK_PUBLIC_OPTIONS: { value: TikTokPrivacyLevel; label: string }[] = [
  { value: 'SELF_ONLY', label: 'Private (only me)' },
  { value: 'MUTUAL_FOLLOW_FRIENDS', label: 'Mutual follows' },
  { value: 'FOLLOWER_OF_CREATOR', label: 'Followers' },
  { value: 'PUBLIC_TO_EVERYONE', label: 'Public' },
]

export function isTikTokPromoteAppAuditedClient(): boolean {
  return process.env.NEXT_PUBLIC_TIKTOK_PROMOTE_APP_AUDITED?.trim().toLowerCase() === 'true'
}

export function tikTokPrivacyOptionsForStudio(): { value: TikTokPrivacyLevel; label: string }[] {
  const audited = isTikTokPromoteAppAuditedClient()
  if (!audited) {
    return [{ value: 'SELF_ONLY', label: 'Private (only me)' }]
  }
  return TIKTOK_PUBLIC_OPTIONS
}

export function parseYouTubePublishPrivacy(raw: unknown): YouTubePublishPrivacy {
  if (raw === 'public' || raw === 'unlisted' || raw === 'private') return raw
  return YOUTUBE_PUBLISH_PRIVACY_DEFAULT
}

export function parseTikTokPublishPrivacyServer(raw: unknown): TikTokPrivacyLevel {
  const audited = isTikTokPromoteAppAudited()
  if (!audited) return 'SELF_ONLY'
  const allowed: TikTokPrivacyLevel[] = [
    'PUBLIC_TO_EVERYONE',
    'MUTUAL_FOLLOW_FRIENDS',
    'FOLLOWER_OF_CREATOR',
    'SELF_ONLY',
  ]
  if (typeof raw === 'string' && (allowed as string[]).includes(raw)) {
    return raw as TikTokPrivacyLevel
  }
  return TIKTOK_PUBLISH_PRIVACY_DEFAULT
}