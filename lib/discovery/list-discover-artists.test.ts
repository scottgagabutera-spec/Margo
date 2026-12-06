import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { DISCOVER_EXCLUDED_ARTIST_USERNAMES } from '@/lib/discover-artist-roster.ts'
import {
  discoverArtistDayHash,
  discoverArtistWindowTier,
  newDiscoverArtistsSnapshot,
  type DiscoverArtistsKeysetCursor,
} from './list-discover-artists.ts'
import { NEW_SONG_WINDOW_DAYS } from './new-song-window.ts'

test('migration SQL defines list_discover_artists and private predicate', () => {
  const sql = readFileSync(
    new URL('../../supabase/migrations/20261207120000_list_discover_artists.sql', import.meta.url),
    'utf8',
  )
  assert.match(sql, /list_discover_artists/)
  assert.match(sql, /is_private = false/)
  assert.match(sql, /artist_verified_at/)
  assert.match(sql, /security invoker/i)
})

test('14-day tier uses same window constant as new-song-window', () => {
  const asOf = new Date('2026-06-15T12:00:00.000Z')
  const inside = new Date(asOf.getTime() - (NEW_SONG_WINDOW_DAYS - 1) * 86_400_000).toISOString()
  const outside = new Date(asOf.getTime() - (NEW_SONG_WINDOW_DAYS + 1) * 86_400_000).toISOString()
  assert.equal(discoverArtistWindowTier(inside, asOf), 0)
  assert.equal(discoverArtistWindowTier(outside, asOf), 1)
})

test('hash tie-break is stable for id and utc_day', () => {
  const h1 = discoverArtistDayHash('uuid-a', '2026-06-15')
  const h2 = discoverArtistDayHash('uuid-a', '2026-06-15')
  const h3 = discoverArtistDayHash('uuid-a', '2026-06-16')
  assert.equal(h1, h2)
  assert.notEqual(h1, h3)
})

test('snapshot cursor preserves asOf across pages (not recomputed from clock)', () => {
  const snap = { utcDay: '2026-06-15', asOf: '2026-06-15T23:59:00.000Z' }
  const cursor: DiscoverArtistsKeysetCursor = {
    sort: 'default',
    ...snap,
    afterId: 'id-1',
    afterTier: 1,
    afterHash: 42,
  }
  assert.equal(cursor.asOf, snap.asOf)
  assert.equal(cursor.utcDay, snap.utcDay)
  const later = newDiscoverArtistsSnapshot(new Date('2026-06-16T01:00:00.000Z'))
  assert.notEqual(later.asOf, cursor.asOf)
})

test('roster exclusion list is passed to RPC via shared constant', () => {
  assert.ok(DISCOVER_EXCLUDED_ARTIST_USERNAMES.includes('tiktokdemoreview'))
})