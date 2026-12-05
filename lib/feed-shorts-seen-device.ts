import type { LyricMoment } from '@/lib/lyric-moments-board'

export const SHORTS_SEEN_STORAGE_KEY = 'margo-shorts-seen-v1'
export const SHORTS_SEEN_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const SHORTS_SEEN_MAX_ENTRIES = 200
export const SHORTS_SEEN_DWELL_MS = 2000

export type ShortsSeenDeviceEntry = {
  songId: string
  artistKey: string
  seenAtMs: number
}

function readRaw(): ShortsSeenDeviceEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(SHORTS_SEEN_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ShortsSeenDeviceEntry[]
    if (!Array.isArray(parsed)) return []
    return parsed
  } catch {
    return []
  }
}

function writeRaw(entries: ShortsSeenDeviceEntry[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SHORTS_SEEN_STORAGE_KEY, JSON.stringify(entries))
  } catch {
    /* private mode */
  }
}

export function pruneShortsSeenEntries(
  entries: ShortsSeenDeviceEntry[],
  nowMs = Date.now(),
): ShortsSeenDeviceEntry[] {
  const cutoff = nowMs - SHORTS_SEEN_TTL_MS
  const fresh = entries.filter((e) => e.seenAtMs >= cutoff)
  return fresh.slice(-SHORTS_SEEN_MAX_ENTRIES)
}

export function readShortsSeenDevice(): ShortsSeenDeviceEntry[] {
  return pruneShortsSeenEntries(readRaw())
}

export function recordShortsSeenOnDevice(songId: string, artistKey: string, nowMs = Date.now()): void {
  const song = songId.trim()
  const artist = artistKey.trim()
  if (!song || !artist) return
  const prev = readShortsSeenDevice()
  const withoutDup = prev.filter((e) => !(e.songId === song && e.artistKey === artist))
  writeRaw(pruneShortsSeenEntries([...withoutDup, { songId: song, artistKey: artist, seenAtMs: nowMs }], nowMs))
}

export function isShortsClipSeenOnDevice(
  clip: Pick<LyricMoment, 'songId' | 'ownerProfileId' | 'artist'>,
  entries: ShortsSeenDeviceEntry[],
): boolean {
  const artistKey = artistKeyForSeen(clip)
  return entries.some((e) => e.songId === clip.songId && e.artistKey === artistKey)
}

export function artistKeyForSeen(clip: Pick<LyricMoment, 'ownerProfileId' | 'artist' | 'songId'>): string {
  const id = (clip.ownerProfileId || '').trim()
  if (id) return id
  return (clip.artist || '').trim().toLowerCase() || clip.songId
}

export type DeprioritizeSeenShortsOptions = {
  /** When true, return clips unchanged (e.g. vibe filter active). */
  skipDeprioritize?: boolean
  /** Songs the viewer chose to replay — keep earlier in order. */
  pinSongIds?: ReadonlySet<string>
  /** Followed artist profile ids — never demote for repeat protection. */
  exemptArtistKeys?: ReadonlySet<string>
  entries?: ShortsSeenDeviceEntry[]
}

/**
 * Move seen clips to the end when other eligible clips exist. Never drops clips.
 */
export function deprioritizeSeenShortsClips(
  clips: LyricMoment[],
  options?: DeprioritizeSeenShortsOptions,
): LyricMoment[] {
  if (options?.skipDeprioritize || clips.length < 2) return clips
  const entries = options?.entries ?? readShortsSeenDevice()
  if (entries.length === 0) return clips

  const pinned = options?.pinSongIds
  const fresh: LyricMoment[] = []
  const seen: LyricMoment[] = []

  const exempt = options?.exemptArtistKeys
  for (const clip of clips) {
    const pin = pinned?.has(clip.songId)
    const artistKey = artistKeyForSeen(clip)
    const followExempt = exempt?.has(artistKey)
    const wasSeen = !pin && !followExempt && isShortsClipSeenOnDevice(clip, entries)
    if (wasSeen) seen.push(clip)
    else fresh.push(clip)
  }

  if (seen.length === 0 || fresh.length === 0) return clips
  return [...fresh, ...seen]
}

export function clearShortsSeenDevice(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(SHORTS_SEEN_STORAGE_KEY)
  } catch {
    /* ignore */
  }
}