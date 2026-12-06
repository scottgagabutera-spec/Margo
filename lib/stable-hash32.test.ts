import assert from 'node:assert/strict'
import test from 'node:test'
import {
  dailyPickStartIndex,
  orderedCandidateLineIndices,
} from './eligible-song-moment-candidates.ts'
import { pickDailyMomentForSong, stableHash32 } from './shorts-shelf-rotation.ts'
import type { LyricMoment } from './lyric-moments-board.ts'

test('stableHash32 FNV-1a test vector "a"', () => {
  assert.equal(stableHash32('a'), 3826002220)
})

test('stableHash32 iterates UTF-16 code units (BMP)', () => {
  assert.equal(stableHash32('\u00E9'), stableHash32('é'))
})

test('orderedCandidateLineIndices first matches pickDailyMomentForSong on sorted lineIds', () => {
  const songId = '550e8400-e29b-41d4-a716-446655440099'
  const utcDay = '2026-12-06'
  const lines = [0, 2, 5, 7]
  const candidates = orderedCandidateLineIndices(songId, lines, utcDay)
  const moments = lines.map((lineId) => ({ lineId, songId })) as LyricMoment[]
  const picked = pickDailyMomentForSong(songId, moments, utcDay)
  assert.equal(candidates[0], picked?.lineId)
})

test('next UTC day can change picked line_index position', () => {
  const songId = 'a1111111-1111-4111-8111-111111111111'
  const lines = [0, 1, 2, 3, 4, 5, 6, 7]
  const d1 = '2026-12-06'
  const d2 = '2026-12-07'
  const c1 = orderedCandidateLineIndices(songId, lines, d1)[0]
  const c2 = orderedCandidateLineIndices(songId, lines, d2)[0]
  assert.notEqual(c1, c2)
  assert.notEqual(dailyPickStartIndex(songId, d1, lines.length), dailyPickStartIndex(songId, d2, lines.length))
})