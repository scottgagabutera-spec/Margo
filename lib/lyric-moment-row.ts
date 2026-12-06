import type { AtmosphereId } from '@/lib/atmosphere'

/** Vibed line used by Discover Moments / Shorts / vibe filters. */
export type LyricMomentRow = {
  lineIndex: number
  text: string
  startSec: number
  endSec: number
  songId: string
  songTitle: string
  artist: string
  ownerProfileId?: string | null
  artwork?: string | null
  audioUrl?: string | null
  vibes: string[]
  atmosphere?: AtmosphereId
}