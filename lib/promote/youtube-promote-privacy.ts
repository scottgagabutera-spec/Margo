/** Auto-promote YouTube uploads until artists can choose visibility in Studio. */
export const YOUTUBE_PROMOTE_DEFAULT_PRIVACY = 'unlisted' as const

export type YouTubePromotePrivacy = 'public' | 'unlisted' | 'private'