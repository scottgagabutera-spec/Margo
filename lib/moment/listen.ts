import type { MargoMoment, MargoMomentLine } from '@/lib/moment/types'
import {
  computePlaybackSegments,
  type PlaybackSegment,
} from '@/lib/moment/playback-segments'

export type MomentListenMode = 'margo-inline' | 'external'

/** External listen destinations resolved from real metadata — never invented. */
export interface MomentListenContext {
  appleMusicUrl?: string | null
  spotifyUrl?: string | null
  youtubeUrlFromSong?: string | null
  /** Post-level YouTube link */
  youtubeUrl?: string | null
  /** iTunes track URL from search provenance (Stage / compose search) */
  itunesTrackUrl?: string | null
}

export interface MomentListenResolution {
  mode: MomentListenMode
  canPlayInline: boolean
  externalUrl: string | null
  songId?: string | null
  audioUrl?: string | null
  snippetStart?: number | null
  snippetEnd?: number | null
  lineLyric?: string | null
  /** Merged plan for multi-line Margo posts (feed playback). */
  playbackSegments?: PlaybackSegment[]
}

function trimUrl(url: string | null | undefined): string | null {
  const s = (url || '').trim()
  if (!s || (!s.startsWith('http://') && !s.startsWith('https://'))) return null
  return s
}

export function appleMusicSearchUrl(song: string, artist: string): string {
  const term = [song, artist].filter(Boolean).join(' ')
  return 'https://music.apple.com/search?term=' + encodeURIComponent(term)
}

export function geniusSearchUrl(song: string, artist: string): string {
  const term = [song, artist].filter(Boolean).join(' ')
  return term ? 'https://genius.com/search?q=' + encodeURIComponent(term) : ''
}

/** Outbound listen URL for a song that is not playable on Margo. */
export function resolveExternalListenUrl(input: {
  songTitle?: string | null
  artistName?: string | null
  appleMusicUrl?: string | null
  spotifyUrl?: string | null
  youtubeUrl?: string | null
  itunesTrackUrl?: string | null
}): string | null {
  const title = (input.songTitle || '').trim()
  const artist = (input.artistName || '').trim()
  return (
    trimUrl(input.appleMusicUrl) ||
    trimUrl(input.spotifyUrl) ||
    trimUrl(input.youtubeUrl) ||
    trimUrl(input.itunesTrackUrl) ||
    (title || artist ? geniusSearchUrl(title, artist) || appleMusicSearchUrl(title, artist) : null)
  )
}

export function externalListenAriaLabel(url: string): string {
  if (url.includes('youtu')) return 'Watch on YouTube'
  if (url.includes('spotify.com')) return 'Listen on Spotify'
  if (url.includes('genius.com')) return 'Listen on Genius'
  if (url.includes('music.apple.com') || url.includes('itunes.apple.com')) return 'Open in Apple Music'
  return 'Listen on the original platform'
}

function lineListenContext(line: MargoMomentLine): MomentListenContext {
  return {
    appleMusicUrl: line.appleMusicUrl,
    spotifyUrl: line.spotifyUrl,
    youtubeUrlFromSong: line.youtubeUrl,
  }
}

function momentLinesToSegmentInput(lines: MargoMomentLine[]) {
  return lines.map((l, i) => ({
    position: l.position ?? i,
    songId: l.songId,
    snippetStart: l.snippetStart,
    snippetEnd: l.snippetEnd,
  }))
}

/** First catalog line with snippet times, else first non-empty lyric line. */
export function primaryLineForListen(moment: MargoMoment): MargoMomentLine | null {
  const playable = moment.lines.find(
    (l) =>
      l.songId &&
      l.audioUrl &&
      l.snippetStart != null &&
      l.snippetEnd != null,
  )
  if (playable) return playable
  return moment.lines.find((l) => l.lyric.trim().length > 0) ?? null
}

function primaryCatalogLineForPlayback(moment: MargoMoment): MargoMomentLine | null {
  const segments = computePlaybackSegments(momentLinesToSegmentInput(moment.lines))
  if (segments.length === 0) return primaryLineForListen(moment)
  const playable = moment.lines.find(
    (l) =>
      l.songId &&
      l.audioUrl &&
      l.snippetStart != null &&
      l.snippetEnd != null,
  )
  return playable ?? primaryLineForListen(moment)
}

function resolveExternalUrl(
  line: MargoMomentLine,
  context: MomentListenContext,
): string {
  const merged: MomentListenContext = {
    ...context,
    ...lineListenContext(line),
  }

  return resolveExternalListenUrl({
    songTitle: line.songTitle,
    artistName: line.artistName,
    appleMusicUrl: merged.appleMusicUrl,
    spotifyUrl: merged.spotifyUrl,
    youtubeUrl: merged.youtubeUrlFromSong || merged.youtubeUrl,
    itunesTrackUrl: merged.itunesTrackUrl,
  }) || appleMusicSearchUrl(line.songTitle, line.artistName)
}

/**
 * Resolve Listen ↗ / inline playback for a canonical Moment.
 * Priority: Margo playable → apple_music_url → spotify → youtube (song) →
 * youtube (post) → iTunes trackViewUrl → Apple Music search.
 */
export function resolveMomentListen(
  moment: MargoMoment,
  context: MomentListenContext = {},
): MomentListenResolution {
  const line = primaryCatalogLineForPlayback(moment)
  if (!line) {
    return {
      mode: 'external',
      canPlayInline: false,
      externalUrl: null,
    }
  }

  const playbackSegments = computePlaybackSegments(momentLinesToSegmentInput(moment.lines))
  const canPlayInline = !!(
    line.songId &&
    line.audioUrl &&
    playbackSegments.length > 0
  )

  if (canPlayInline) {
    const first = playbackSegments[0]
    const combinedLyric = moment.lines.map((l) => l.lyric.trim()).filter(Boolean).join('\n')
    return {
      mode: 'margo-inline',
      canPlayInline: true,
      externalUrl: null,
      songId: line.songId,
      audioUrl: line.audioUrl,
      snippetStart: first.startSec,
      snippetEnd: playbackSegments[playbackSegments.length - 1].endSec,
      lineLyric: combinedLyric || line.lyric,
      playbackSegments,
    }
  }

  return {
    mode: 'external',
    canPlayInline: false,
    externalUrl: resolveExternalUrl(line, context),
    songId: line.songId ?? null,
    audioUrl: line.audioUrl ?? null,
    snippetStart: line.snippetStart ?? null,
    snippetEnd: line.snippetEnd ?? null,
    lineLyric: line.lyric,
  }
}
