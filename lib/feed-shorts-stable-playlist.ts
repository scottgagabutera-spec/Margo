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
): { clips: LyricMoment[]; recyclingPass: boolean } {
  const remaining = dailyPool.filter((c) => !alreadyShown.has(feedShortsClipStableKey(c)))
  const recyclingPass = remaining.length === 0 && dailyPool.length > 0
  const source = recyclingPass ? dailyPool : remaining
  if (source.length === 0) {
    return { clips: [], recyclingPass: false }
  }

  const ordered = deprioritizeSeenShortsClips(source as ShortsClipCandidate[], {
    entries: seenEntries,
  }) as LyricMoment[]

  const batch = rotateShortsBatch(ordered as ShortsClipCandidate[], utcHourSlot + 1, {
    batchSize,
  }) as LyricMoment[]

  const out: LyricMoment[] = []
  const seenInBatch = new Set<string>()
  for (const clip of batch) {
    const key = feedShortsClipStableKey(clip)
    if (!recyclingPass && alreadyShown.has(key)) continue
    if (seenInBatch.has(key)) continue
    seenInBatch.add(key)
    out.push(clip)
  }
  if (out.length === 0 && recyclingPass) {
    const fallback = rotateShortsBatch(ordered as ShortsClipCandidate[], utcHourSlot + 2, {
      batchSize: 1,
    }) as LyricMoment[]
    return { clips: fallback.slice(0, 1), recyclingPass: true }
  }
  return { clips: out, recyclingPass }
}

export function mergeAppendedPlaylist(
  current: LyricMoment[],
  append: LyricMoment[],
  options?: { allowRepeatKeys?: boolean },
): LyricMoment[] {
  if (append.length === 0) return current
  const allowRepeatKeys = options?.allowRepeatKeys === true
  const keys = new Set(current.map(feedShortsClipStableKey))
  const merged = [...current]
  for (const clip of append) {
    const key = feedShortsClipStableKey(clip)
    if (!allowRepeatKeys && keys.has(key)) continue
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