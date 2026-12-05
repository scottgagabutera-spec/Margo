import type { LyricMoment } from '@/lib/lyric-moments-board'

export type ShortsAnalyticsSource = 'feed_shorts' | 'feed_shorts_strip' | 'discover' | 'promote_preview'

/** Stable moment id for catalog snippets (no user ids). */
export function shortsMomentId(clip: Pick<LyricMoment, 'songId' | 'lineId' | 'start' | 'end'>): string {
  return `${clip.songId}_${clip.lineId}_${clip.start.toFixed(2)}_${clip.end.toFixed(2)}`
}

export function shortsClipAnalyticsProps(
  clip: LyricMoment,
  source: ShortsAnalyticsSource,
  extra?: Record<string, string | number | boolean | null>,
): Record<string, string | number | boolean | null> {
  return {
    source,
    song_id: clip.songId,
    song_title: clip.songTitle,
    artist_name: clip.artist,
    moment_id: shortsMomentId(clip),
    line_id: clip.lineId,
    ...extra,
  }
}