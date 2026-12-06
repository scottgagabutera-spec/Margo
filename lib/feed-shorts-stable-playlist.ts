import type { LyricMoment } from './lyric-moments-board.ts'
import {
  deprioritizeSeenShortsClips,
  type ShortsSeenDeviceEntry,
} from './feed-shorts-seen-device.ts'
import {
  rotateShortsBatch,
  SHORTS_BATCH_SIZE,
  type ShortsClipCandidate,
} from './shorts-shelf-rotation.ts'

export function feedShortsClipStableKey(clip: Pick<LyricMoment, 'songId' | 'lineId'>): string {
  return `${clip.songId}::${clip.lineId}`
}

/** Freeze server batch order — never deprioritize seen mid-session. */
export function buildStableInitialPlaylist(clips: LyricMoment[]): LyricMoment[] {
  return [...clips]
}

/**
 * Next rotated batch for append-only paging. Seen affects ordering here only
 * (next batch), not clips already on screen.
 */
export function buildNextShortsPlaylistBatch(
  dailyPool: LyricMoment[],
  alreadyShown: ReadonlySet<string>,
  seenEntries: ShortsSeenDeviceEntry[],
  utcHourSlot: number,
  batchSize = SHORTS_BATCH_SIZE,
): LyricMoment[] {
  const remaining = dailyPool.filter((c) => !alreadyShown.has(feedShortsClipStableKey(c)))
  if (remaining.length === 0) return []

  const ordered = deprioritizeSeenShortsClips(remaining as ShortsClipCandidate[], {
    entries: seenEntries,
  }) as LyricMoment[]

  const batch = rotateShortsBatch(ordered as ShortsClipCandidate[], utcHourSlot + 1, {
    batchSize,
  }) as LyricMoment[]

  const out: LyricMoment[] = []
  const seenInBatch = new Set<string>()
  for (const clip of batch) {
    const key = feedShortsClipStableKey(clip)
    if (alreadyShown.has(key) || seenInBatch.has(key)) continue
    seenInBatch.add(key)
    out.push(clip)
  }
  return out
}

export function mergeAppendedPlaylist(current: LyricMoment[], append: LyricMoment[]): LyricMoment[] {
  if (append.length === 0) return current
  const keys = new Set(current.map(feedShortsClipStableKey))
  const merged = [...current]
  for (const clip of append) {
    const key = feedShortsClipStableKey(clip)
    if (keys.has(key)) continue
    keys.add(key)
    merged.push(clip)
  }
  return merged
}

/**
 * Pager policy: freeze the first on-screen batch; later `clips` prop updates only append
 * new stable keys at the end (never replace or reorder clips already shown).
 */
export function syncFeedShortsPlaylistFromClips(
  playlist: LyricMoment[],
  playlistKeys: ReadonlySet<string>,
  clips: LyricMoment[],
  initialized: boolean,
): { playlist: LyricMoment[]; playlistKeys: Set<string>; initialized: boolean } {
  if (clips.length === 0) {
    return { playlist, playlistKeys: new Set(playlistKeys), initialized }
  }
  if (!initialized || playlist.length === 0) {
    const initial = buildStableInitialPlaylist(clips)
    return {
      playlist: initial,
      playlistKeys: new Set(initial.map(feedShortsClipStableKey)),
      initialized: true,
    }
  }
  const toAppend = clips.filter((c) => !playlistKeys.has(feedShortsClipStableKey(c)))
  if (toAppend.length === 0) {
    return { playlist, playlistKeys: new Set(playlistKeys), initialized: true }
  }
  const merged = mergeAppendedPlaylist(playlist, toAppend)
  return {
    playlist: merged,
    playlistKeys: new Set(merged.map(feedShortsClipStableKey)),
    initialized: true,
  }
}