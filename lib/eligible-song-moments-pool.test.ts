import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { DISCOVER_HOME_CANDIDATE_SONGS, POOL_MAX_SONGS, POOL_PAGE_SIZE } from './eligible-song-moment-candidates.ts'
import { capDiscoverHomeSongs } from './discover-home-logic.ts'
import type { Song } from '../hooks/useSongs.ts'

test('named pool limits', () => {
  assert.equal(POOL_MAX_SONGS, 1_000)
  assert.equal(DISCOVER_HOME_CANDIDATE_SONGS, 50)
  assert.equal(POOL_PAGE_SIZE, 50)
})

test('pool inflight dedupe in source', () => {
  const src = readFileSync(new URL('./eligible-song-moments-pool.ts', import.meta.url), 'utf8')
  assert.match(src, /poolBuildInflight/)
})

test('pool surfaces RPC errors unless function is missing', () => {
  const src = readFileSync(new URL('./eligible-song-moments-pool.ts', import.meta.url), 'utf8')
  assert.match(src, /rpcFunctionMissing/)
  assert.match(src, /rpcMissing/)
})

test('no OFFSET in discovery or Shorts moment fetch paths', () => {
  const poolSrc = readFileSync(new URL('./eligible-song-moments-pool.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(poolSrc, /\.range\s*\(/)
  let prefetchSrc = readFileSync(new URL('./primary-tab-prefetch.ts', import.meta.url), 'utf8')
  prefetchSrc = prefetchSrc.replace(
    /export async function fetchSongsLightBatch[\s\S]*?\n}\n/,
    '',
  )
  assert.doesNotMatch(prefetchSrc, /\.range\s*\(/)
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
})

test('migration returns candidate_line_indices array', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/20261206120000_list_eligible_song_moments.sql', import.meta.url),
    'utf8',
  )
  assert.match(sql, /candidate_line_indices integer\[\]/)
  assert.match(sql, /must both be null or both set/)
  assert.match(sql, /distinct ll\.line_index/)
})