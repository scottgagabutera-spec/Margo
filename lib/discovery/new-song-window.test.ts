import assert from 'node:assert/strict'
import test from 'node:test'
import {
  NEW_SONG_WINDOW_DAYS,
  applyNewSongWindowOrder,
  interleaveAdjacentOwners,
  isInNewSongWindow,
} from './new-song-window.ts'

const MS_PER_DAY = 86_400_000

function isoDaysAgo(days: number, now: Date): string {
  return new Date(now.getTime() - days * MS_PER_DAY).toISOString()
}

test('isInNewSongWindow: inside, on boundary, and outside 14 days', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')
  assert.equal(isInNewSongWindow(isoDaysAgo(3, now), now), true)
  assert.equal(isInNewSongWindow(isoDaysAgo(NEW_SONG_WINDOW_DAYS, now), now), true)
  assert.equal(isInNewSongWindow(isoDaysAgo(NEW_SONG_WINDOW_DAYS + 0.001, now), now), false)
})

test('applyNewSongWindowOrder: new window newest first, then prior trending order', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')
  const songs = [
    { id: 'old-high', createdAt: isoDaysAgo(60, now), artist: 'A' },
    { id: 'new-a', createdAt: isoDaysAgo(2, now), artist: 'B' },
    { id: 'new-b', createdAt: isoDaysAgo(5, now), artist: 'C' },
    { id: 'mid', createdAt: isoDaysAgo(30, now), artist: 'D' },
  ]
  const ordered = applyNewSongWindowOrder(
    songs,
    (s) => s.createdAt,
    (s) => s.artist,
    now,
  )
  assert.deepEqual(
    ordered.map((s) => s.id),
    ['new-a', 'new-b', 'old-high', 'mid'],
  )
  assert.equal(ordered.length, songs.length)
})

test('applyNewSongWindowOrder: deterministic across calls', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')
  const items = [
    { id: '1', createdAt: isoDaysAgo(1, now), owner: 'x' },
    { id: '2', createdAt: isoDaysAgo(40, now), owner: 'x' },
    { id: '3', createdAt: isoDaysAgo(2, now), owner: 'y' },
  ]
  const a = applyNewSongWindowOrder(items, (i) => i.createdAt, (i) => i.owner, now)
  const b = applyNewSongWindowOrder(items, (i) => i.createdAt, (i) => i.owner, now)
  assert.deepEqual(a, b)
})

test('interleaveAdjacentOwners: breaks back-to-back when alternative exists', () => {
  const items = [
    { id: 'a1', owner: 'A' },
    { id: 'a2', owner: 'A' },
    { id: 'b1', owner: 'B' },
    { id: 'a3', owner: 'A' },
  ]
  const out = interleaveAdjacentOwners(items, (i) => i.owner)
  for (let i = 1; i < out.length; i++) {
    if (out[i].owner === out[i - 1].owner) {
      let hasLaterAlt = false
      for (let j = i + 1; j < items.length; j++) {
        if (items[j].owner !== out[i - 1].owner) {
          hasLaterAlt = true
          break
        }
      }
      assert.ok(!hasLaterAlt, 'unexpected adjacent same owner when swap was possible')
    }
  }
  assert.equal(out.length, items.length)
  assert.deepEqual(out.map((i) => i.id).sort(), items.map((i) => i.id).sort())
})

test('interleaveAdjacentOwners: 1, 2, and 30 owners stay stable', () => {
  const one = [{ id: 'solo', owner: 'only' }]
  assert.deepEqual(interleaveAdjacentOwners(one, (i) => i.owner), one)

  const two = [
    { id: '1', owner: 'A' },
    { id: '2', owner: 'B' },
  ]
  assert.deepEqual(interleaveAdjacentOwners(two, (i) => i.owner), two)

  const many = Array.from({ length: 30 }, (_, i) => ({
    id: `s${i}`,
    owner: `artist-${i}`,
  }))
  const mixed = [...many, { id: 'dup', owner: 'artist-0' }, { id: 'dup2', owner: 'artist-0' }]
  const result = interleaveAdjacentOwners(mixed, (i) => i.owner)
  assert.equal(result.length, mixed.length)
})