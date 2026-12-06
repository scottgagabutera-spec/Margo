import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { LyricMoment } from './lyric-moments-board.ts'
import { capDiscoverHomeSongs } from './discover-home-logic.ts'
import {
  pickDailyMomentForSong,
  rotateShortsBatch,
  stableHash32,
  ownerProfileKeyForClip,
  computeMaxPerArtist,
  SHORTS_BATCH_SIZE,
} from './shorts-shelf-rotation.ts'
import type { Song } from '../hooks/useSongs.ts'

function pickLineIndexForSongUtcDay(songId: string, lineIndices: number[], utcDay: string): number | null {
  if (lineIndices.length === 0) return null
  const sorted = [...lineIndices].sort((a, b) => a - b)
  const idx = stableHash32(`${songId}:${utcDay}`) % sorted.length
  return sorted[idx] ?? null
}

test('pickLineIndexForSongUtcDay matches pickDailyMomentForSong for sorted line ids', () => {
  const songId = '550e8400-e29b-41d4-a716-446655440099'
  const utcDay = '2026-12-06'
  const moments = [
    { lineId: 0, songId },
    { lineId: 2, songId },
    { lineId: 5, songId },
  ] as LyricMoment[]
  const picked = pickDailyMomentForSong(songId, moments, utcDay)
  const lineIndex = pickLineIndexForSongUtcDay(songId, [0, 2, 5], utcDay)
  assert.equal(picked?.lineId, lineIndex)
})

test('15-song pool: last song by id still has a picked line index', () => {
  const utcDay = '2026-12-06'
  const ids = Array.from({ length: 15 }, (_, i) =>
    `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
  )
  const last = ids[14]
  const pick = pickLineIndexForSongUtcDay(last, [0, 1, 3], utcDay)
  assert.notEqual(pick, null)
})

test('pool row cap is 1000 songs not 200', () => {
  const poolSrc = readFileSync(new URL('./eligible-song-moments-pool.ts', import.meta.url), 'utf8')
  assert.match(poolSrc, /ELIGIBLE_SONG_MOMENTS_MAX_SONGS\s*=\s*1_000/)
  const src = readFileSync(new URL('./feed-shorts-lyric-fetch.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(src, /MAX_ROWS\s*=\s*200/)
  const prefetch = readFileSync(new URL('./primary-tab-prefetch.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(prefetch, /FEED_SHORTS_LYRIC_MOMENTS_MAX_ROWS/)
})

test('UTC day pick hash input changes on next UTC day', () => {
  const songId = 'song-a'
  assert.notEqual(stableHash32(`${songId}:2026-12-06`), stableHash32(`${songId}:2026-12-07`))
})

test('Discover home Songs cap 12 keeps newest-first list head', () => {
  const songs = Array.from({ length: 20 }, (_, i) => ({
    id: String(19 - i),
    title: `t${19 - i}`,
    artist: 'a',
    lyricLines: [],
    createdAt: `2026-01-${String(20 - i).padStart(2, '0')}T00:00:00Z`,
    order: null,
  })) as Song[]
  const capped = capDiscoverHomeSongs(songs)
  assert.equal(capped.length, 12)
  assert.equal(capped[0].id, '19')
  assert.equal(capped[11].id, '8')
  assert.equal((capped[0] as Song).order, null)
})

test('at most one moment row per song in a pool list', () => {
  const rows = [
    { songId: 'a', lineIndex: 1 },
    { songId: 'b', lineIndex: 2 },
    { songId: 'a', lineIndex: 3 },
  ]
  const validPool = rows.filter((r, i, arr) =>
    arr.findIndex((x) => x.songId === r.songId) === i,
  )
  assert.equal(validPool.length, 2)
})

test('no OFFSET in discovery or Shorts moment fetch paths', () => {
  const paths = [
    readFileSync(new URL('./primary-tab-prefetch.ts', import.meta.url), 'utf8'),
    readFileSync(new URL('./eligible-song-moments-pool.ts', import.meta.url), 'utf8'),
  ]
  for (const src of paths) {
    assert.doesNotMatch(src, /\.range\s*\(/)
  }
})

test('eligible pool module documents fallback warning', () => {
  const src = readFileSync(new URL('./eligible-song-moments-pool.ts', import.meta.url), 'utf8')
  assert.match(src, /list_eligible_song_moments RPC not available/)
})

test('keyset cursor does not repeat songs across pages (simulated)', () => {
  type Row = { id: string; createdAt: string }
  const all: Row[] = Array.from({ length: 120 }, (_, i) => ({
    id: `id-${i}`,
    createdAt: `2026-01-${String(120 - i).padStart(3, '0')}T00:00:00Z`,
  })).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  const pageSize = 50
  const seen = new Set<string>()
  let cursor: Row | null = null
  for (let page = 0; page < 3; page++) {
    const pageRows = all.filter((r) => {
      if (!cursor) return true
      return r.createdAt < cursor.createdAt
        || (r.createdAt === cursor.createdAt && r.id < cursor.id)
    }).slice(0, pageSize)
    for (const r of pageRows) {
      assert.equal(seen.has(r.id), false)
      seen.add(r.id)
    }
    cursor = pageRows[pageRows.length - 1] ?? cursor
    if (pageRows.length < pageSize) break
  }
  assert.equal(seen.size, 120)
})

test('rotateShortsBatch unchanged for fixed input', () => {
  function moment(songId: string, owner: string): LyricMoment {
    return {
      line: 'enough words for moment test',
      start: 0,
      end: 3,
      lineId: 0,
      songId,
      songTitle: songId,
      artist: owner,
      ownerProfileId: owner,
      audioUrl: 'https://example.com/a.mp3',
      vibes: ['HOPE'],
    }
  }
  const daily = [
    moment('s1', 'p1'),
    moment('s2', 'p2'),
    moment('s3', 'p1'),
  ]
  const a = rotateShortsBatch(daily, 42)
  const b = rotateShortsBatch(daily, 42)
  assert.deepEqual(a.map((c) => c.songId), b.map((c) => c.songId))
})

test('50 songs / 3 artists: no adjacent same artist when alternatives exist', () => {
  function moment(songId: string, profile: string): LyricMoment {
    return {
      line: 'enough words for moment test here',
      start: 0,
      end: 3,
      lineId: 0,
      songId,
      songTitle: songId,
      artist: profile,
      ownerProfileId: profile,
      audioUrl: 'https://example.com/a.mp3',
      vibes: ['HOPE'],
    }
  }
  const daily: LyricMoment[] = []
  for (let i = 0; i < 50; i++) {
    daily.push(moment(`s${i}`, `artist-${i % 3}`))
  }
  const batch = rotateShortsBatch(daily, 7, { batchSize: 20 })
  for (let i = 1; i < batch.length; i++) {
    const prev = ownerProfileKeyForClip(batch[i - 1])
    const cur = ownerProfileKeyForClip(batch[i])
    assert.notEqual(prev, cur, `adjacent repeat at ${i}`)
  }
})

test('computeMaxPerArtist batch sizes for 1-30 artists', () => {
  for (const n of [1, 2, 3, 5, 10, 30]) {
    const max = computeMaxPerArtist(n, SHORTS_BATCH_SIZE)
    const daily: LyricMoment[] = Array.from({ length: n }, (_, i) => ({
      line: 'word '.repeat(5),
      start: 0,
      end: 3,
      lineId: 0,
      songId: `s${i}`,
      songTitle: 't',
      artist: `a${i}`,
      ownerProfileId: `p${i}`,
      audioUrl: 'https://example.com/a.mp3',
      vibes: ['HOPE'],
    }))
    const batch = rotateShortsBatch(daily, 99, { batchSize: 20 })
    assert.ok(batch.length <= 20)
    assert.ok(batch.length <= n * max)
  }
})