import type { LyricMoment } from './lyric-moments-board.ts'
import {
  deprioritizeSeenShortsClips,
  isShortsClipSeenOnDevice,
  type ShortsSeenDeviceEntry,
} from './feed-shorts-seen-device.ts'
import {
  ownerProfileKeyForClip,
  rotateShortsBatch,
  stableHash32,
  SHORTS_BATCH_SIZE,
  type ShortsClipCandidate,
} from './shorts-shelf-rotation.ts'

export function feedShortsClipStableKey(clip: Pick<LyricMoment, 'songId' | 'lineId'>): string {
  return `${clip.songId}::${clip.lineId}`
}

/** Stable identity for resetting recycle cursor when the daily pool changes. */
export function shortsDailyPoolSignature(dailyPool: ReadonlyArray<LyricMoment>): string {
  return [...dailyPool].map(feedShortsClipStableKey).sort().join('\0')
}

export type ShortsRecycleCursor = {
  poolSignature: string
  utcDay: string
  passIndex: number
  offsetInPass: number
}

/** Freeze server batch order — never deprioritize seen mid-session. */
export function buildStableInitialPlaylist(clips: LyricMoment[]): LyricMoment[] {
  return [...clips]
}

/**
 * Full walk of clips: one clip per song, round-robin by owner (no per-artist cap).
 * Start artist rotates deterministically per UTC day and pass index.
 */
export function roundRobinFullPassOrder(
  clips: LyricMoment[],
  utcDay: string,
  passIndex: number,
): LyricMoment[] {
  if (clips.length === 0) return []
  const byArtist = new Map<string, LyricMoment[]>()
  for (const clip of clips) {
    const key = ownerProfileKeyForClip(clip)
    const list = byArtist.get(key) ?? []
    list.push(clip)
    byArtist.set(key, list)
  }
  for (const [key, list] of byArtist) {
    list.sort((a, b) => stableHash32(a.songId) - stableHash32(b.songId))
    byArtist.set(key, list)
  }

  const artists = [...byArtist.keys()].sort()
  const artistCount = artists.length
  if (artistCount === 0) return []

  const start = stableHash32(`${utcDay}:${passIndex}`) % artistCount
  const indexByArtist = new Map<string, number>()
  const out: LyricMoment[] = []
  let remaining = clips.length

  while (remaining > 0) {
    let progressed = false
    for (let step = 0; step < artistCount; step++) {
      const artist = artists[(start + step) % artistCount]
      const list = byArtist.get(artist)!
      const idx = indexByArtist.get(artist) ?? 0
      if (idx >= list.length) continue
      out.push(list[idx])
      indexByArtist.set(artist, idx + 1)
      remaining -= 1
      progressed = true
    }
    if (!progressed) break
  }
  return out
}

/** One full recycle pass: unseen-on-device first, then seen; each segment is a full owner round-robin. */
export function buildRecyclePassOrder(
  dailyPool: LyricMoment[],
  seenEntries: ShortsSeenDeviceEntry[],
  utcDay: string,
  passIndex: number,
): LyricMoment[] {
  const ordered = deprioritizeSeenShortsClips(dailyPool as ShortsClipCandidate[], {
    entries: seenEntries,
  }) as LyricMoment[]

  const fresh: LyricMoment[] = []
  const seen: LyricMoment[] = []
  for (const clip of ordered) {
    if (seenEntries.length > 0 && isShortsClipSeenOnDevice(clip, seenEntries)) {
      seen.push(clip)
    } else {
      fresh.push(clip)
    }
  }

  return [
    ...roundRobinFullPassOrder(fresh, utcDay, passIndex),
    ...roundRobinFullPassOrder(seen, utcDay, passIndex + 1),
  ]
}

function resolveRecycleCursor(
  dailyPool: LyricMoment[],
  utcDay: string,
  recycleCursor: ShortsRecycleCursor | null | undefined,
): ShortsRecycleCursor {
  const poolSignature = shortsDailyPoolSignature(dailyPool)
  if (
    recycleCursor
    && recycleCursor.poolSignature === poolSignature
    && recycleCursor.utcDay === utcDay
  ) {
    return recycleCursor
  }
  return { poolSignature, utcDay, passIndex: 0, offsetInPass: 0 }
}

function takeRecyclePassSlice(
  dailyPool: LyricMoment[],
  seenEntries: ShortsSeenDeviceEntry[],
  utcDay: string,
  cursor: ShortsRecycleCursor,
  batchSize: number,
): { clips: LyricMoment[]; recycleCursor: ShortsRecycleCursor } {
  let { passIndex, offsetInPass } = cursor
  const out: LyricMoment[] = []

  while (out.length < batchSize && dailyPool.length > 0) {
    const passOrder = buildRecyclePassOrder(dailyPool, seenEntries, utcDay, passIndex)
    if (passOrder.length === 0) break

    if (offsetInPass >= passOrder.length) {
      passIndex += 1
      offsetInPass = 0
      continue
    }

    const take = Math.min(batchSize - out.length, passOrder.length - offsetInPass)
    out.push(...passOrder.slice(offsetInPass, offsetInPass + take))
    offsetInPass += take

    if (offsetInPass >= passOrder.length) {
      passIndex += 1
      offsetInPass = 0
    }
  }

  return {
    clips: out,
    recycleCursor: {
      ...cursor,
      passIndex,
      offsetInPass,
    },
  }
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
  options?: {
    utcDay?: string
    recycleCursor?: ShortsRecycleCursor | null
  },
): { clips: LyricMoment[]; recyclingPass: boolean; recycleCursor?: ShortsRecycleCursor } {
  const remaining = dailyPool.filter((c) => !alreadyShown.has(feedShortsClipStableKey(c)))
  const recyclingPass = remaining.length === 0 && dailyPool.length > 0
  if (recyclingPass) {
    const utcDay = options?.utcDay ?? ''
    const cursor = resolveRecycleCursor(dailyPool, utcDay, options?.recycleCursor)
    const { clips, recycleCursor } = takeRecyclePassSlice(
      dailyPool,
      seenEntries,
      utcDay,
      cursor,
      batchSize,
    )
    return { clips, recyclingPass: true, recycleCursor }
  }

  const source = remaining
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
    if (alreadyShown.has(key)) continue
    if (seenInBatch.has(key)) continue
    seenInBatch.add(key)
    out.push(clip)
  }
  return { clips: out, recyclingPass: false }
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