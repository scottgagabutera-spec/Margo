import { buildLyricMomentsFromRows } from '@/lib/lyric-moments-board'
import type { CatalogLyricAtom } from '@/lib/catalog-lyric-unit'
import type { LyricMomentRow } from '@/lib/lyric-moment-row'
import { ELIGIBLE_CANDIDATE_LINES_PER_SONG } from '@/lib/eligible-song-moment-candidates'
import { parseAtmosphere } from '@/lib/atmosphere'

export type ResolveSongMeta = {
  songId: string
  songTitle: string
  artist: string
  ownerProfileId: string
  artwork?: string | null
  audioUrl?: string | null
  atmosphere?: ReturnType<typeof parseAtmosphere>
}

/**
 * RPC returns 1–3 unique candidates in daily rotation order.
 * Fallback path builds the same shape via `orderedCandidateLineIndices` locally.
 */
export function normalizeCandidateLineIndices(indices: number[]): number[] {
  const seen = new Set<number>()
  const out: number[] = []
  for (const lineIndex of indices) {
    if (!Number.isFinite(lineIndex) || seen.has(lineIndex)) continue
    seen.add(lineIndex)
    out.push(lineIndex)
    if (out.length >= ELIGIBLE_CANDIDATE_LINES_PER_SONG) break
  }
  return out
}

/** First candidate that survives `buildLyricMomentsFromRows` (shuffle off). */
export function resolveFirstBuildableMomentRow(
  meta: ResolveSongMeta,
  candidateLineIndices: number[],
  atomsBySong: CatalogLyricAtom[],
): LyricMomentRow | null {
  const candidates = normalizeCandidateLineIndices(candidateLineIndices)
  for (const lineIndex of candidates) {
    const atom = atomsBySong.find((a) => a.lineIndex === lineIndex)
    const vibes = atom?.vibes?.filter(Boolean) ?? []
    if (vibes.length === 0) continue
    const row: LyricMomentRow = {
      lineIndex,
      text: atom?.text ?? '',
      startSec: atom?.startSec ?? 0,
      endSec: atom?.endSec ?? 0,
      songId: meta.songId,
      songTitle: meta.songTitle,
      artist: meta.artist,
      ownerProfileId: meta.ownerProfileId,
      artwork: meta.artwork,
      audioUrl: meta.audioUrl,
      vibes,
      atmosphere: meta.atmosphere,
    }
    const built = buildLyricMomentsFromRows([row], { [meta.songId]: atomsBySong }, {
      shuffle: false,
    })
    if (built.length > 0) return row
  }
  return null
}