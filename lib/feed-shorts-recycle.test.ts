import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import type { LyricMoment } from '@/lib/lyric-moments-board.ts'
import {
  buildNextShortsPlaylistBatch,
  buildRecyclePassOrder,
  buildStableInitialPlaylist,
  feedShortsClipStableKey,
  mergeAppendedPlaylist,
  type ShortsRecycleCursor,
} from './feed-shorts-stable-playlist.ts'
import { buildShortsShelfClips, ownerProfileKeyForClip } from './shorts-shelf-rotation.ts'
import type { ShortsSeenDeviceEntry } from './feed-shorts-seen-device.ts'

function makeClip(songId: string, owner: string, artistLabel: string): LyricMoment {
  return {
    songId,
    lineId: 0,
    line: 'lyric',
    songTitle: songId,
    artist: artistLabel,
    ownerProfileId: owner,
    vibes: ['HOPE'],
    audioUrl: 'https://cdn.example/a.mp3',
    artwork: '',
  }
}

function margoSkylerPool(): LyricMoment[] {
  const out: LyricMoment[] = []
  for (let i = 0; i < 14; i++) out.push(makeClip(`margo-${i}`, 'owner-margo', 'Margo'))
  out.push(makeClip('skyler-0', 'owner-skyler', 'Skyler'))
  return out
}

function simulateRecyclePasses(
  pool: LyricMoment[],
  batchSize: number,
  utcDay: string,
  seen: ShortsSeenDeviceEntry[] = [],
  passCount = 3,
): string[][] {
  const allKeys = new Set(pool.map(feedShortsClipStableKey))
  let cursor: ShortsRecycleCursor | null = null
  const passes: string[][] = []
  let currentPass: string[] = []

  for (let hour = 0; hour < 200 && passes.length < passCount; hour += 1) {
    const r = buildNextShortsPlaylistBatch(pool, allKeys, seen, hour, batchSize, {
      utcDay,
      recycleCursor: cursor,
    })
    if (!r.recyclingPass || r.clips.length === 0) break
    cursor = r.recycleCursor ?? cursor
    for (const c of r.clips) {
      const k = feedShortsClipStableKey(c)
      if (currentPass.length > 0 && currentPass.includes(k)) {
        passes.push(currentPass)
        currentPass = [k]
      } else {
        currentPass.push(k)
      }
    }
  }
  if (currentPass.length === pool.length) passes.push(currentPass)
  return passes
}

describe('shorts recycle full-pool pass', () => {
  const utcDay = '2026-06-15'

  test('14 Margo + 1 Skyler: three full passes, Skyler once per pass', () => {
    const pool = margoSkylerPool()
    const passes = simulateRecyclePasses(pool, 4, utcDay)
    assert.ok(passes.length >= 3)
    const expectedKeys = new Set(pool.map(feedShortsClipStableKey))
    for (let i = 0; i < 3; i++) {
      const pass = passes[i]
      assert.equal(pass.length, 15, `pass ${i + 1} length`)
      assert.equal(new Set(pass).size, 15, `pass ${i + 1} unique`)
      for (const k of pass) assert.ok(expectedKeys.has(k))
      assert.equal(pass.filter((k) => k.startsWith('skyler')).length, 1)
    }
  })

  test('1 artist 15 songs: pass covers all 15 once', () => {
    const pool = Array.from({ length: 15 }, (_, i) => makeClip(`s${i}`, 'o1', 'A'))
    const order = buildRecyclePassOrder(pool, [], utcDay, 0)
    assert.equal(order.length, 15)
    assert.equal(new Set(order.map(feedShortsClipStableKey)).size, 15)
  })

  test('30 artists x 1 song: pass covers 30 once, no adjacent same owner', () => {
    const pool = Array.from({ length: 30 }, (_, i) =>
      makeClip(`song-${i}`, `owner-${i}`, `Artist ${i}`),
    )
    const order = buildRecyclePassOrder(pool, [], utcDay, 0)
    assert.equal(order.length, 30)
    for (let i = 1; i < order.length; i++) {
      assert.notEqual(
        ownerProfileKeyForClip(order[i - 1]),
        ownerProfileKeyForClip(order[i]),
      )
    }
  })

  test('1 song only: recycle repeats without crashing', () => {
    const pool = [makeClip('solo', 'o1', 'A')]
    let keys = new Set(pool.map(feedShortsClipStableKey))
    let cursor: ShortsRecycleCursor | null = null
    for (let i = 0; i < 5; i++) {
      const r = buildNextShortsPlaylistBatch(pool, keys, [], 10 + i, 1, { utcDay, recycleCursor: cursor })
      assert.equal(r.recyclingPass, true)
      assert.equal(r.clips.length, 1)
      assert.equal(r.clips[0].songId, 'solo')
      cursor = r.recycleCursor ?? cursor
    }
  })

  test('empty pool: no crash', () => {
    const r = buildNextShortsPlaylistBatch([], new Set(), [], 1)
    assert.deepEqual(r.clips, [])
    assert.equal(r.recyclingPass, false)
  })

  test('on-screen head frozen across recycle appends', () => {
    const pool = margoSkylerPool()
    const now = new Date(`${utcDay}T10:00:00.000Z`)
    const shelf = buildShortsShelfClips(pool, now)
    let playlist = buildStableInitialPlaylist(shelf.clips)
    const head = playlist.slice(0, 3).map(feedShortsClipStableKey)
    let keys = new Set(playlist.map(feedShortsClipStableKey))
    let cursor: ShortsRecycleCursor | null = null
    for (let i = 0; i < 8; i++) {
      const r = buildNextShortsPlaylistBatch(pool, keys, [], 20 + i, 4, { utcDay, recycleCursor: cursor })
      if (r.clips.length === 0) break
      cursor = r.recycleCursor ?? cursor
      playlist = mergeAppendedPlaylist(playlist, r.clips, { allowRepeatKeys: r.recyclingPass })
      keys = new Set(playlist.map(feedShortsClipStableKey))
      assert.deepEqual(playlist.slice(0, 3).map(feedShortsClipStableKey), head)
    }
  })

  test('all clips seen on device: pass still covers every key once', () => {
    const pool = margoSkylerPool()
    const seen: ShortsSeenDeviceEntry[] = pool.map((c) => ({
      songId: c.songId,
      artistKey: ownerProfileKeyForClip(c),
      seenAtMs: Date.now(),
    }))
    const order = buildRecyclePassOrder(pool, seen, utcDay, 0)
    assert.equal(order.length, 15)
    assert.equal(new Set(order.map(feedShortsClipStableKey)).size, 15)
  })

  test('non-recycle append unchanged with small pool', () => {
    const pool = [makeClip('a', 'p1', 'A'), makeClip('b', 'p1', 'A'), makeClip('c', 'p1', 'A'), makeClip('d', 'p1', 'A')]
    const keys = new Set(['a::0', 'b::0'])
    const { clips, recyclingPass } = buildNextShortsPlaylistBatch(pool, keys, [], 100, 2)
    assert.equal(recyclingPass, false)
    assert.ok(clips.every((c) => !keys.has(feedShortsClipStableKey(c))))
  })
})