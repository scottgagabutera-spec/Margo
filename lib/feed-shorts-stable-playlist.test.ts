import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import type { LyricMoment } from '@/lib/lyric-moments-board.ts'
import {
  buildNextShortsPlaylistBatch,
  buildStableInitialPlaylist,
  feedShortsClipStableKey,
  mergeAppendedPlaylist,
  syncFeedShortsPlaylistFromClips,
} from './feed-shorts-stable-playlist.ts'

function clip(id: string, line: number): LyricMoment {
  return {
    songId: id,
    lineId: line,
    line: `line ${id}-${line}`,
    songTitle: id,
    artist: 'A',
    audioUrl: 'https://cdn.example/a.mp3',
    ownerProfileId: 'p1',
    vibes: ['hopeful'],
    artwork: '',
  }
}

describe('feed-shorts-stable-playlist', () => {
  test('initial batch order is frozen', () => {
    const batch = [clip('a', 0), clip('b', 0), clip('c', 0)]
    const stable = buildStableInitialPlaylist(batch)
    assert.deepEqual(stable.map(feedShortsClipStableKey), ['a::0', 'b::0', 'c::0'])
    const again = buildStableInitialPlaylist(batch)
    assert.deepEqual(again, stable)
  })

  test('append adds new clips without duplicates or reordering existing', () => {
    const current = [clip('a', 0), clip('b', 0)]
    const keys = new Set(current.map(feedShortsClipStableKey))
    const pool = [clip('a', 0), clip('b', 0), clip('c', 0), clip('d', 0)]
    const { clips: next } = buildNextShortsPlaylistBatch(pool, keys, [], 100, 2)
    const merged = mergeAppendedPlaylist(current, next)
    assert.equal(merged.length, current.length + next.length)
    assert.deepEqual(merged.slice(0, 2).map(feedShortsClipStableKey), ['a::0', 'b::0'])
    const allKeys = merged.map(feedShortsClipStableKey)
    assert.equal(new Set(allKeys).size, allKeys.length)
  })

  test('exhausted pool recycling appends without reordering on-screen head', () => {
    const pool = [clip('a', 0), clip('b', 0), clip('c', 0)]
    let playlist = buildStableInitialPlaylist(pool)
    const keys = new Set(playlist.map(feedShortsClipStableKey))
    const { clips: recycled, recyclingPass } = buildNextShortsPlaylistBatch(pool, keys, [], 200, 2)
    assert.equal(recyclingPass, true)
    assert.ok(recycled.length > 0)
    playlist = mergeAppendedPlaylist(playlist, recycled, { allowRepeatKeys: recyclingPass })
    assert.deepEqual(playlist.slice(0, 3).map(feedShortsClipStableKey), ['a::0', 'b::0', 'c::0'])
    assert.ok(playlist.length > 3)
  })

  test('multi-step pool updates do not reorder the frozen head', () => {
    let playlist: LyricMoment[] = []
    let keys = new Set<string>()
    let initialized = false
    const step1 = [clip('a', 0), clip('b', 0)]
    let r = syncFeedShortsPlaylistFromClips(playlist, keys, step1, initialized)
    playlist = r.playlist
    keys = r.playlistKeys
    initialized = r.initialized
    const step2 = [clip('b', 0), clip('a', 0), clip('c', 0)]
    r = syncFeedShortsPlaylistFromClips(playlist, keys, step2, initialized)
    assert.deepEqual(r.playlist.slice(0, 2).map(feedShortsClipStableKey), ['a::0', 'b::0'])
    const step3 = [clip('c', 0), clip('d', 0), clip('a', 0)]
    r = syncFeedShortsPlaylistFromClips(r.playlist, r.playlistKeys, step3, true)
    assert.deepEqual(r.playlist[0].songId, 'a')
    assert.deepEqual(r.playlist[1].songId, 'b')
  })

  test('swipe forward 2 back 1 returns same clip identity', () => {
    let playlist: LyricMoment[] = []
    let keys = new Set<string>()
    const batch = [clip('s1', 1), clip('s2', 2), clip('s3', 3)]
    const r1 = syncFeedShortsPlaylistFromClips(playlist, keys, batch.slice(0, 2), false)
    playlist = r1.playlist
    keys = r1.playlistKeys
    const at1 = playlist[1]
    const r2 = syncFeedShortsPlaylistFromClips(playlist, keys, batch, true)
    assert.equal(r2.playlist[1].songId, at1.songId)
    assert.equal(r2.playlist[1].lineId, at1.lineId)
    assert.equal(r2.playlist[0].songId, playlist[0].songId)
  })

  test('swipe-back index maps to same clip after simulated append', () => {
    const batch = [clip('s1', 1), clip('s2', 2)]
    let playlist = buildStableInitialPlaylist(batch)
    const atIndex1 = playlist[1]
    const { clips: append } = buildNextShortsPlaylistBatch(
      [clip('s1', 1), clip('s2', 2), clip('s3', 3)],
      new Set(playlist.map(feedShortsClipStableKey)),
      [],
      50,
      1,
    )
    playlist = mergeAppendedPlaylist(playlist, append)
    assert.equal(playlist[1].songId, atIndex1.songId)
    assert.equal(playlist[1].lineId, atIndex1.lineId)
  })
})