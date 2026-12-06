import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { CatalogLyricAtom } from './catalog-lyric-unit.ts'
import {
  normalizeCandidateLineIndices,
  resolveFirstBuildableMomentRow,
} from './eligible-song-moment-resolve.ts'
import { orderedCandidateLineIndices } from './eligible-song-moment-candidates.ts'

const meta = {
  songId: 'song-test',
  songTitle: 'T',
  artist: 'A',
  ownerProfileId: 'owner-1',
}

function atoms(spec: Array<{ i: number; text: string; vibes: string[] }>): CatalogLyricAtom[] {
  return spec.map((s) => ({
    lineIndex: s.i,
    text: s.text,
    startSec: s.i,
    endSec: s.i + 1,
    vibes: s.vibes,
  }))
}

test('short vibed line joins neighbour and builds moment', () => {
  const songAtoms = atoms([
    { i: 0, text: 'one two three', vibes: [] },
    { i: 1, text: 'hey there friend', vibes: ['HOPE'] },
    { i: 2, text: 'four five six seven', vibes: [] },
  ])
  const row = resolveFirstBuildableMomentRow(meta, [1], songAtoms)
  assert.ok(row)
  assert.equal(row.lineIndex, 1)
})

test('too short with no neighbour window — contributes nothing', () => {
  const songAtoms = atoms([
    { i: 0, text: 'nope', vibes: ['HOPE'] },
  ])
  const row = resolveFirstBuildableMomentRow(meta, [0], songAtoms)
  assert.equal(row, null)
})

test('first candidate fails, second succeeds', () => {
  const songAtoms = atoms([
    { i: 0, text: 'nope alone', vibes: ['HOPE'] },
    { i: 3, text: 'one two three four', vibes: ['LOVE'] },
  ])
  const row = resolveFirstBuildableMomentRow(meta, [0, 3], songAtoms)
  assert.ok(row)
  assert.equal(row.lineIndex, 3)
})

test('single distinct vibed line returns one candidate', () => {
  const songAtoms = atoms([
    { i: 2, text: 'one two three four', vibes: ['CHILL'] },
  ])
  const c = orderedCandidateLineIndices('song-solo', [2], '2026-12-06')
  assert.deepEqual(c, [2])
  const row = resolveFirstBuildableMomentRow(meta, c, songAtoms)
  assert.equal(row?.lineIndex, 2)
})

test('three vibes on one line — candidate list contains line once', () => {
  const indices = orderedCandidateLineIndices('song-multi-vibe', [5, 5, 5], '2026-12-06')
  assert.deepEqual(indices, [5])
  const songAtoms = atoms([
    { i: 5, text: 'one two three four', vibes: ['HOPE', 'LOVE', 'CHILL'] },
  ])
  const row = resolveFirstBuildableMomentRow(meta, indices, songAtoms)
  assert.equal(row?.lineIndex, 5)
})

test('all three candidates fail — no crash, null row', () => {
  const songAtoms = atoms([
    { i: 0, text: 'x', vibes: ['HOPE'] },
    { i: 1, text: 'y', vibes: ['LOVE'] },
    { i: 2, text: 'z', vibes: ['CHILL'] },
  ])
  const row = resolveFirstBuildableMomentRow(meta, [0, 1, 2], songAtoms)
  assert.equal(row, null)
})

test('normalizeCandidateLineIndices accepts length 1 to 3 and dedupes', () => {
  assert.deepEqual(normalizeCandidateLineIndices([3, 3, 4]), [3, 4])
  assert.deepEqual(normalizeCandidateLineIndices([1]), [1])
  assert.equal(normalizeCandidateLineIndices([0, 1, 2, 9]).length, 3)
})

test('migration SQL distinct lines and at most 3 unique candidates', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/20261206120000_list_eligible_song_moments.sql', import.meta.url),
    'utf8',
  )
  assert.match(sql, /select distinct ll\.line_index/)
  assert.match(sql, /least\(3, p\.n\)/)
  assert.match(sql, /excluded from anonymous discovery/)
})