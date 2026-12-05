import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import type { LyricMoment } from './lyric-moments-board.ts'
import {
  deprioritizeSeenShortsClips,
  pruneShortsSeenEntries,
  recordShortsSeenOnDevice,
  SHORTS_SEEN_TTL_MS,
  type ShortsSeenDeviceEntry,
} from './feed-shorts-seen-device.ts'

function clip(songId: string, profileId: string): LyricMoment {
  return {
    line: 'enough words here',
    start: 0,
    end: 2,
    lineId: 0,
    songId,
    songTitle: songId,
    artist: 'A',
    ownerProfileId: profileId,
    vibes: ['HOPE'],
  }
}

describe('feed-shorts-seen-device', () => {
  test('deprioritize moves seen to end when alternatives exist', () => {
    const entries: ShortsSeenDeviceEntry[] = [
      { songId: 's1', artistKey: 'p1', seenAtMs: Date.now() },
    ]
    const order = deprioritizeSeenShortsClips(
      [clip('s1', 'p1'), clip('s2', 'p2')],
      { entries },
    )
    assert.equal(order[0].songId, 's2')
    assert.equal(order[1].songId, 's1')
  })

  test('pinSongIds keeps settled clip first even when marked seen', () => {
    const entries: ShortsSeenDeviceEntry[] = [
      { songId: 's1', artistKey: 'p1', seenAtMs: Date.now() },
    ]
    const order = deprioritizeSeenShortsClips(
      [clip('s1', 'p1'), clip('s2', 'p2')],
      { entries, pinSongIds: new Set(['s1']) },
    )
    assert.equal(order[0].songId, 's1')
    assert.equal(order[1].songId, 's2')
  })

  test('skip deprioritize leaves order', () => {
    const entries: ShortsSeenDeviceEntry[] = [
      { songId: 's1', artistKey: 'p1', seenAtMs: Date.now() },
    ]
    const order = deprioritizeSeenShortsClips(
      [clip('s1', 'p1'), clip('s2', 'p2')],
      { entries, skipDeprioritize: true },
    )
    assert.equal(order[0].songId, 's1')
  })

  test('prune drops expired', () => {
    const now = Date.now()
    const pruned = pruneShortsSeenEntries(
      [{ songId: 'a', artistKey: 'b', seenAtMs: now - SHORTS_SEEN_TTL_MS - 1 }],
      now,
    )
    assert.equal(pruned.length, 0)
  })

  test('recordShortsSeenOnDevice dedupes', () => {
    const g = globalThis as typeof globalThis & { localStorage?: Storage; window?: Window & typeof globalThis }
    g.window = globalThis as Window & typeof globalThis
    const store = new Map<string, string>()
    g.localStorage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => { store.set(k, v) },
      removeItem: (k) => { store.delete(k) },
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    }
    recordShortsSeenOnDevice('s1', 'p1', 100)
    recordShortsSeenOnDevice('s1', 'p1', 200)
    const raw = JSON.parse(store.get('margo-shorts-seen-v1') || '[]') as ShortsSeenDeviceEntry[]
    assert.equal(raw.length, 1)
    assert.equal(raw[0].seenAtMs, 200)
    delete g.localStorage
    delete g.window
  })
})