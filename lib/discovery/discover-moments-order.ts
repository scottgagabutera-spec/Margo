import type { LyricMoment } from '@/lib/lyric-moments-board'
import { applyNewSongWindowOrder } from '@/lib/discovery/new-song-window'
import { groupMomentsBySong, pickDailyMomentForSong } from '@/lib/shorts-shelf-rotation'

/** One moment per song, UTC-day-stable pick (same rule as Shorts daily pool). */
export function oneMomentPerSongForUtcDay(
  moments: LyricMoment[],
  utcDay: string,
): LyricMoment[] {
  const bySong = groupMomentsBySong(moments)
  const songIds = [...bySong.keys()].sort()
  const out: LyricMoment[] = []
  for (const songId of songIds) {
    const list = bySong.get(songId)!
    const pick = pickDailyMomentForSong(songId, list, utcDay)
    if (pick) out.push(pick)
  }
  return out
}

export function orderLyricMomentsForDiscover(
  moments: LyricMoment[],
  songCreatedAtById: ReadonlyMap<string, string | undefined>,
  utcDay: string,
  now: Date,
): LyricMoment[] {
  const onePerSong = oneMomentPerSongForUtcDay(moments, utcDay)
  return applyNewSongWindowOrder(
    onePerSong,
    (m) => songCreatedAtById.get(m.songId),
    (m) => m.ownerProfileId?.trim() || m.artist.trim().toLowerCase(),
    now,
  )
}