import { stableHash32 } from './shorts-shelf-rotation.ts'

/** Max songs loaded for feed Shorts / full Discover moments catalog pool. */
export const POOL_MAX_SONGS = 1_000

/** Discover home Moments row: newest eligible songs (not the full pool). */
export const DISCOVER_HOME_CANDIDATE_SONGS = 50

export const POOL_PAGE_SIZE = 50

/** Max vibed line candidates per song per UTC day (SQL returns 1..this many unique lines). */
export const ELIGIBLE_CANDIDATE_LINES_PER_SONG = 3

/**
 * UTF-16 code units (same as `String.prototype.charCodeAt` / TS stableHash32).
 * ASCII UUIDs and YYYY-MM-DD dates are identical in UTF-8 bytes and UTF-16 code units.
 */
export function dailyPickStartIndex(songId: string, utcDay: string, vibedLineCount: number): number {
  if (vibedLineCount <= 0) return 0
  return stableHash32(`${songId}:${utcDay}`) % vibedLineCount
}

/**
 * Fallback-path rotation (when RPC is missing): distinct vibed lines sorted by line_index,
 * start at `hash % n`, then next lines in rotation — up to min(3, n) **unique** indices.
 *
 * **RPC path:** SQL `candidate_line_indices` order is authoritative; app does not recompute.
 * `pickDailyMomentForSong` is fallback-only and may pick a different line for the same song/day.
 */
export function orderedCandidateLineIndices(
  songId: string,
  lineIndices: number[],
  utcDay: string,
  maxCandidates = ELIGIBLE_CANDIDATE_LINES_PER_SONG,
): number[] {
  const sorted = [...new Set(lineIndices)].sort((a, b) => a - b)
  const n = sorted.length
  if (n === 0) return []
  const start = dailyPickStartIndex(songId, utcDay, n)
  const limit = Math.min(maxCandidates, n)
  const out: number[] = []
  for (let k = 0; k < limit; k++) {
    out.push(sorted[(start + k) % n])
  }
  return out
}

export function assertEligibleSongCursorPair(
  afterCreatedAt: string | null,
  afterId: string | null,
): void {
  const a = afterCreatedAt != null
  const b = afterId != null
  if (a !== b) {
    throw new Error('list_eligible_song_moments: after_created_at and after_id must both be null or both set')
  }
}

export function rpcFunctionMissing(error: { code?: string; message: string }): boolean {
  if (error.code === '42883' || error.code === 'PGRST202') return true
  return /could not find the function/i.test(error.message)
}
