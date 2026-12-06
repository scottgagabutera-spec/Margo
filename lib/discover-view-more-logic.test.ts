import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DISCOVER_VM_CONTROLS,
  filterMomentsByVibe,
  filterPostsByVibe,
  sortArtistsCatalog,
  sortSongsCatalog,
  sortSongsCatalogDiscoverDefault,
  countSongsByOwnerProfile,
} from './discover-view-more-logic.ts'
import type { LyricMoment } from './lyric-moments-board.ts'

function moment(vibes: string[]): LyricMoment {
  return {
    line: 'test line',
    start: 0,
    end: 1,
    lineId: 0,
    songId: 's1',
    songTitle: 'T',
    artist: 'A',
    vibes,
  }
}

test('controls guard: only listed controls per page', () => {
  assert.deepEqual(DISCOVER_VM_CONTROLS.moments, ['vibe-chips'])
  assert.deepEqual(DISCOVER_VM_CONTROLS.songs, ['vibe-chips', 'sort-segment'])
  assert.deepEqual(DISCOVER_VM_CONTROLS.resonance, ['vibe-chips', 'sort-segment'])
  assert.deepEqual(DISCOVER_VM_CONTROLS.artists, ['sort-segment'])
})

test('moments Hope filter preserves subset with new-window ordering intent', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')
  const msDay = 86_400_000
  const songs = [
    {
      id: 's-new',
      title: 'N',
      plays: 1,
      resonates: 0,
      lyricUses: 0,
      createdAt: new Date(now.getTime() - 2 * msDay).toISOString(),
      artist: 'A',
    },
    {
      id: 's-old',
      title: 'O',
      plays: 500,
      resonates: 0,
      lyricUses: 0,
      createdAt: new Date(now.getTime() - 100 * msDay).toISOString(),
      artist: 'B',
    },
  ]
  const ordered = sortSongsCatalogDiscoverDefault(songs as never, now)
  const hopeIds = new Set(['s-new'])
  const vibeFiltered = ordered.filter((s) => hopeIds.has(s.id))
  assert.equal(vibeFiltered.length, 1)
  assert.equal(vibeFiltered[0].id, 's-new')
})

test('moments Hope filter and ALL restore', () => {
  const pool = [moment(['HOPE']), moment(['CHILL']), moment(['HOPE', 'JOY'])]
  const hope = filterMomentsByVibe(pool, 'HOPE')
  assert.equal(hope.length, 2)
  assert.equal(filterMomentsByVibe(pool, 'ALL').length, 3)
})

test('discover default trending puts 3-day-old song before higher-play older songs', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')
  const msDay = 86_400_000
  const songs = [
    {
      id: 'stale-hit',
      title: 'Hit',
      plays: 10_000,
      resonates: 0,
      lyricUses: 0,
      createdAt: new Date(now.getTime() - 90 * msDay).toISOString(),
      artist: 'Veteran',
    },
    {
      id: 'fresh',
      title: 'Fresh',
      plays: 10,
      resonates: 0,
      lyricUses: 0,
      createdAt: new Date(now.getTime() - 3 * msDay).toISOString(),
      artist: 'Newcomer',
    },
  ]
  const ordered = sortSongsCatalogDiscoverDefault(songs as never, now)
  assert.equal(ordered[0].id, 'fresh')
  const trendingOnly = sortSongsCatalog(songs as never, 'trending')
  assert.equal(trendingOnly[0].id, 'stale-hit')
})

test('songs sort modes change order', () => {
  const songs = [
    { id: 'a', title: 'Zed', plays: 1, resonates: 0, lyricUses: 100 },
    { id: 'b', title: 'Alpha', plays: 500, resonates: 0, lyricUses: 1 },
    { id: 'c', title: 'Mid', plays: 10, resonates: 10, lyricUses: 50 },
  ]
  const trending = sortSongsCatalog(songs, 'trending')
  assert.equal(trending[0].id, 'b')
  const top = sortSongsCatalog(songs, 'top')
  assert.equal(top[0].id, 'a')
  const az = sortSongsCatalog(songs, 'az')
  assert.equal(az[0].title, 'Alpha')
})

test('artists sorted A–Z by display name then username', () => {
  const sorted = sortArtistsCatalog([
    { id: '2', username: 'zee', displayName: 'Zara', avatarUrl: null, artistStatus: null },
    { id: '1', username: 'amy', displayName: 'Amy', avatarUrl: null, artistStatus: null },
  ])
  assert.equal(sorted[0].displayName, 'Amy')
})

test('artist song counts use owner_profile_id rows', () => {
  const map = countSongsByOwnerProfile([
    { owner_profile_id: 'p1' },
    { owner_profile_id: 'p1' },
    { owner_profile_id: 'p2' },
    { owner_profile_id: null },
  ])
  assert.equal(map.get('p1'), 2)
  assert.equal(map.get('p2'), 1)
})

test('resonance vibe filter uses post emotion', () => {
  const posts = [
    { id: '1', songId: 's', text: 'x', emotion: 'HOPE' },
    { id: '2', songId: 's', text: 'y', emotion: 'CHILL' },
  ]
  assert.equal(filterPostsByVibe(posts as never, 'HOPE').length, 1)
})
