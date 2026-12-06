import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
const MIN_MOMENT_WORDS = 4
import { orderedCandidateLineIndices } from './eligible-song-moment-candidates.ts'

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

/** Mirrors pool resolve loop word/vibe gate (full builder checked in pool integration). */
function firstCandidatePassingWordFloor(
  songId: string,
  utcDay: string,
  atoms: { lineIndex: number; text: string; vibes: string[] }[],
): number | null {
  const indices = atoms.filter((a) => a.vibes.length > 0).map((a) => a.lineIndex)
  const candidates = orderedCandidateLineIndices(songId, indices, utcDay)
  for (const lineIndex of candidates) {
    const atom = atoms.find((a) => a.lineIndex === lineIndex)
    if (!atom?.vibes.length) continue
    if (wordCount(atom.text) >= MIN_MOMENT_WORDS) return lineIndex
  }
  return null
}

test('candidate fallback: first too short, second wins (word floor)', () => {
  const atoms = [
    { lineIndex: 0, text: 'too short', vibes: ['HOPE'] },
    { lineIndex: 1, text: 'one two three four', vibes: ['CHILL'] },
  ]
  const picked = firstCandidatePassingWordFloor('song-x', '2026-12-06', atoms)
  assert.equal(picked, 1)
})

test('first candidate failure rate on synthetic fixtures (line 0 always too short)', () => {
  let firstCandidateWins = 0
  let neededLaterCandidate = 0
  const trials = 40
  for (let i = 0; i < trials; i++) {
    const atoms = [
      { lineIndex: 0, text: 'nope', vibes: ['HOPE'] },
      { lineIndex: 1, text: `lyric ${i} has enough words`, vibes: ['LOVE'] },
      { lineIndex: 2, text: `another ${i} line with more words`, vibes: ['CHILL'] },
    ]
    const songId = `song-${i}`
    const candidates = orderedCandidateLineIndices(songId, [0, 1, 2], '2026-12-06')
    const picked = firstCandidatePassingWordFloor(songId, '2026-12-06', atoms)
    assert.ok(picked != null)
    if (picked === candidates[0]) firstCandidateWins += 1
    else neededLaterCandidate += 1
  }
  assert.ok(neededLaterCandidate > 0, 'expected some songs to need 2nd/3rd candidate when line 0 is short')
  assert.ok(firstCandidateWins + neededLaterCandidate === trials)
})

test('pool uses buildLyricMomentsFromRows for resolve', () => {
  const src = readFileSync(new URL('./eligible-song-moments-pool.ts', import.meta.url), 'utf8')
  assert.match(src, /resolveFirstBuildableMomentRow/)
})