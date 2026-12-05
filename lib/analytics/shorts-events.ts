import { trackEvent } from '@/lib/analytics/track'
import type { LyricMoment } from '@/lib/lyric-moments-board'
import {
  shortsClipAnalyticsProps,
  type ShortsAnalyticsSource,
} from '@/lib/analytics/shorts-clip-props'

type ShortsExtra = Record<string, string | number | boolean | null>

function trackShorts(
  event:
    | 'shorts_impression'
    | 'shorts_play_started'
    | 'shorts_watch_duration'
    | 'shorts_completed'
    | 'shorts_skipped'
    | 'shorts_replayed'
    | 'shorts_resonated'
    | 'shorts_shared'
    | 'artist_followed_from_shorts',
  clip: LyricMoment,
  source: ShortsAnalyticsSource,
  extra?: ShortsExtra,
): void {
  trackEvent(event, shortsClipAnalyticsProps(clip, source, extra))
}

export function trackShortsImpression(clip: LyricMoment, source: ShortsAnalyticsSource = 'feed_shorts'): void {
  trackShorts('shorts_impression', clip, source)
}

export function trackShortsPlayStarted(
  clip: LyricMoment,
  source: ShortsAnalyticsSource = 'feed_shorts',
  extra?: ShortsExtra,
): void {
  trackShorts('shorts_play_started', clip, source, extra)
}

export function trackShortsWatchDuration(
  clip: LyricMoment,
  watchedMs: number,
  progress: number,
  source: ShortsAnalyticsSource = 'feed_shorts',
): void {
  trackShorts('shorts_watch_duration', clip, source, {
    watched_ms: Math.round(watchedMs),
    progress_pct: Math.round(progress * 1000) / 1000,
  })
}

export function trackShortsCompleted(clip: LyricMoment, source: ShortsAnalyticsSource = 'feed_shorts'): void {
  trackShorts('shorts_completed', clip, source)
}

export function trackShortsSkipped(
  clip: LyricMoment,
  watchedMs: number,
  progress: number,
  source: ShortsAnalyticsSource = 'feed_shorts',
): void {
  trackShorts('shorts_skipped', clip, source, {
    watched_ms: Math.round(watchedMs),
    progress_pct: Math.round(progress * 1000) / 1000,
  })
}

export function trackShortsReplayed(clip: LyricMoment, source: ShortsAnalyticsSource = 'feed_shorts'): void {
  trackShorts('shorts_replayed', clip, source)
}

export function trackShortsResonated(clip: LyricMoment, source: ShortsAnalyticsSource = 'feed_shorts'): void {
  trackShorts('shorts_resonated', clip, source)
}

export function trackShortsShared(
  clip: LyricMoment,
  channel: string,
  source: ShortsAnalyticsSource = 'feed_shorts',
): void {
  trackShorts('shorts_shared', clip, source, { channel })
}

export function trackArtistFollowedFromShorts(
  clip: LyricMoment,
  source: ShortsAnalyticsSource = 'feed_shorts',
): void {
  trackShorts('artist_followed_from_shorts', clip, source)
}