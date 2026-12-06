import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  dailyPickStartIndex,
  orderedCandidateLineIndices,
} from './eligible-song-moment-candidates.ts'
import { stableHash32 } from './shorts-shelf-rotation.ts'

test('stableHash32 FNV-1a test vector "a"', () => {
  assert.equal(stableHash32('a'), 3826002220)
})

test('stableHash32 iterates UTF-16 code units (BMP)', () => {
  assert.equal(stableHash32('\u00E9'), stableHash32('é'))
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

test('parity docs: RPC order authoritative; pickDailyMomentForSong fallback-only', () => {
  const pool = readFileSync(new URL('./eligible-song-moments-pool.ts', import.meta.url), 'utf8')
  const candidates = readFileSync(new URL('./eligible-song-moment-candidates.ts', import.meta.url), 'utf8')
  assert.match(candidates, /RPC path.*authoritative/i)
  assert.match(candidates, /pickDailyMomentForSong.*fallback/i)
  assert.match(pool, /normalizeCandidateLineIndices/)
})