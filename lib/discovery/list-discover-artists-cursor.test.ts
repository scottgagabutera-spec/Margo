import assert from 'node:assert/strict'
import test from 'node:test'
import { DISCOVER_EXCLUDED_ARTIST_USERNAMES } from '@/lib/discover-artist-roster.ts'
import {
  assertDiscoverArtistsCursorPair,
  cursorFromLastRow,
  discoverArtistDayHash,
  fetchDiscoverArtistsPage,
  newDiscoverArtistsSnapshot,
  type DiscoverArtistsSort,
} from './list-discover-artists.ts'
import { NEW_SONG_WINDOW_DAYS } from './new-song-window.ts'

type SimArtist = {
  id: string
  username: string
  displayName: string | null
  artistVerifiedAt: string | null
  isPrivate?: boolean
  isAdmin?: boolean
  deactivatedAt?: string | null
  artistStatus?: string
}

type RpcRow = {
  profile_id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  artist_status: string
  artist_verified_at: string | null
  live_song_count: number
  window_tier: number
  day_hash: number
  az_sort_key: string
  snapshot_utc_day: string
  snapshot_as_of: string
}

function azKey(displayName: string | null, username: string): string {
  const d = (displayName ?? '').trim()
  return (d.length > 0 ? d : username).toLowerCase()
}

function windowTier(verifiedAt: string | null, asOfIso: string): 0 | 1 {
  if (!verifiedAt) return 1
  const asOf = new Date(asOfIso).getTime()
  const t = new Date(verifiedAt).getTime()
  const start = asOf - NEW_SONG_WINDOW_DAYS * 86_400_000
  if (t >= start && t <= asOf) return 0
  return 1
}

function eligible(artist: SimArtist, excludedLower: Set<string>): boolean {
  if (!artist.username) return false
  if (artist.isPrivate) return false
  if (artist.isAdmin) return false
  if (artist.deactivatedAt) return false
  const st = artist.artistStatus ?? 'active'
  if (st !== 'active' && st !== 'warned') return false
  if (excludedLower.has(artist.username.toLowerCase())) return false
  return true
}

function simulateListDiscoverArtists(
  catalog: SimArtist[],
  args: {
    sort: DiscoverArtistsSort
    pageSize: number
    utcDay: string
    asOf: string
    afterTier?: number | null
    afterVerifiedAt?: string | null
    afterHash?: number | null
    afterAzKey?: string | null
    afterId?: string | null
  },
): RpcRow[] {
  const excluded = new Set(
    [...DISCOVER_EXCLUDED_ARTIST_USERNAMES].map((u) => u.toLowerCase()),
  )
  const base = catalog
    .filter((a) => eligible(a, excluded))
    .map((a) => {
      const wtier = windowTier(a.artistVerifiedAt, args.asOf)
      return {
        profile_id: a.id,
        username: a.username,
        display_name: a.displayName,
        avatar_url: null,
        artist_status: a.artistStatus ?? 'active',
        artist_verified_at: a.artistVerifiedAt,
        live_song_count: 0,
        window_tier: wtier,
        day_hash: discoverArtistDayHash(a.id, args.utcDay),
        az_sort_key: azKey(a.displayName, a.username),
      }
    })

  const filtered = base.filter((b) => {
    if (!args.afterId) return true
    if (args.sort === 'az') {
      return (
        args.afterAzKey != null &&
        (b.az_sort_key > args.afterAzKey ||
          (b.az_sort_key === args.afterAzKey && b.profile_id > args.afterId))
      )
    }
    if (args.sort === 'newest') {
      const av = args.afterVerifiedAt ?? new Date(0).toISOString()
      return (
        b.artist_verified_at != null &&
        (b.artist_verified_at < av ||
          (b.artist_verified_at === av && b.profile_id < args.afterId))
      )
    }
    const tier = args.afterTier ?? 1
    if (b.window_tier > tier) return true
    if (b.window_tier < tier) return false
    if (tier === 0) {
      const av = args.afterVerifiedAt ?? new Date(0).toISOString()
      return (
        b.artist_verified_at != null &&
        (b.artist_verified_at < av ||
          (b.artist_verified_at === av && b.profile_id < args.afterId))
      )
    }
    const h = args.afterHash ?? 0
    return (
      b.day_hash > h || (b.day_hash === h && b.profile_id > args.afterId)
    )
  })

  const sorted = [...filtered].sort((a, b) => {
    if (args.sort === 'az') {
      if (a.az_sort_key !== b.az_sort_key) return a.az_sort_key < b.az_sort_key ? -1 : 1
      return a.profile_id < b.profile_id ? -1 : a.profile_id > b.profile_id ? 1 : 0
    }
    if (args.sort === 'newest') {
      const avA = a.artist_verified_at ?? ''
      const avB = b.artist_verified_at ?? ''
      if (avA !== avB) return avA > avB ? -1 : 1
      return a.profile_id < b.profile_id ? 1 : a.profile_id > b.profile_id ? -1 : 0
    }
    if (a.window_tier !== b.window_tier) return a.window_tier - b.window_tier
    if (a.window_tier === 0) {
      const avA = a.artist_verified_at ?? ''
      const avB = b.artist_verified_at ?? ''
      if (avA !== avB) return avA > avB ? -1 : 1
      return a.profile_id < b.profile_id ? 1 : a.profile_id > b.profile_id ? -1 : 0
    }
    if (a.day_hash !== b.day_hash) return a.day_hash - b.day_hash
    return a.profile_id < b.profile_id ? -1 : a.profile_id > b.profile_id ? 1 : 0
  })

  return sorted.slice(0, args.pageSize).map((r) => ({
    ...r,
    snapshot_utc_day: args.utcDay,
    snapshot_as_of: args.asOf,
  }))
}

function makeMockSupabase(catalog: SimArtist[]) {
  return {
    rpc(name: string, params: Record<string, unknown>) {
      assert.equal(name, 'list_discover_artists')
      const rows = simulateListDiscoverArtists(catalog, {
        sort: params.p_sort as DiscoverArtistsSort,
        pageSize: params.p_page_size as number,
        utcDay: params.p_utc_day as string,
        asOf: params.p_as_of as string,
        afterTier: (params.p_after_tier as number | null) ?? null,
        afterVerifiedAt: (params.p_after_verified_at as string | null) ?? null,
        afterHash: (params.p_after_hash as number | null) ?? null,
        afterAzKey: (params.p_after_az_key as string | null) ?? null,
        afterId: (params.p_after_id as string | null) ?? null,
      })
      return Promise.resolve({ data: rows, error: null })
    },
  }
}

function fixtureCatalog(): SimArtist[] {
  const asOf = '2026-06-15T12:00:00.000Z'
  const inside = new Date(new Date(asOf).getTime() - 3 * 86_400_000).toISOString()
  const outside = new Date(new Date(asOf).getTime() - 20 * 86_400_000).toISOString()
  const boundaryIn = new Date(new Date(asOf).getTime() - NEW_SONG_WINDOW_DAYS * 86_400_000 + 60_000).toISOString()
  const boundaryOut = new Date(new Date(asOf).getTime() - NEW_SONG_WINDOW_DAYS * 86_400_000 - 60_000).toISOString()
  return [
    { id: '00000000-0000-4000-8000-000000000001', username: 'alpha', displayName: 'Alpha', artistVerifiedAt: inside },
    { id: '00000000-0000-4000-8000-000000000002', username: 'beta', displayName: 'Beta', artistVerifiedAt: outside },
    { id: '00000000-0000-4000-8000-000000000003', username: 'gamma', displayName: 'Gamma', artistVerifiedAt: inside },
    { id: '00000000-0000-4000-8000-000000000004', username: 'delta', displayName: 'Delta', artistVerifiedAt: outside },
    { id: '00000000-0000-4000-8000-000000000005', username: 'epsilon', displayName: 'Epsilon', artistVerifiedAt: inside },
    { id: '00000000-0000-4000-8000-000000000006', username: 'zeta', displayName: 'Zeta', artistVerifiedAt: outside },
    { id: '00000000-0000-4000-8000-000000000007', username: 'same-a', displayName: 'Twin', artistVerifiedAt: inside },
    { id: '00000000-0000-4000-8000-000000000008', username: 'same-b', displayName: 'Twin', artistVerifiedAt: outside },
    { id: '00000000-0000-4000-8000-000000000009', username: 'tiktokdemoreview', displayName: 'Excluded Demo', artistVerifiedAt: inside },
    { id: '00000000-0000-4000-8000-00000000000a', username: 'priv', displayName: 'Private', artistVerifiedAt: inside, isPrivate: true },
    { id: '00000000-0000-4000-8000-00000000000b', username: 'bound-in', displayName: 'BoundIn', artistVerifiedAt: boundaryIn },
    { id: '00000000-0000-4000-8000-00000000000c', username: 'bound-out', displayName: 'BoundOut', artistVerifiedAt: boundaryOut },
  ]
}

const SNAP = { utcDay: '2026-06-15', asOf: '2026-06-15T12:00:00.000Z' }

async function collectAllPages(
  sort: DiscoverArtistsSort,
  pageSize: number,
  catalog: SimArtist[],
  snapshot = SNAP,
) {
  const supabase = makeMockSupabase(catalog) as never
  const ids: string[] = []
  let cursor = null as Awaited<ReturnType<typeof fetchDiscoverArtistsPage>>['nextCursor']
  for (let page = 0; page < 10; page++) {
    const res = await fetchDiscoverArtistsPage(supabase, {
      sort,
      pageSize,
      cursor: page === 0 ? null : cursor,
      snapshot: page === 0 ? snapshot : undefined,
    })
    if (page > 0) {
      assert.equal(res.snapshot.utcDay, snapshot.utcDay)
      assert.equal(res.snapshot.asOf, snapshot.asOf)
    }
    ids.push(...res.artists.map((a) => a.id))
    if (!res.nextCursor) break
    assertDiscoverArtistsCursorPair(res.nextCursor)
    assert.equal(res.nextCursor.utcDay, snapshot.utcDay)
    assert.equal(res.nextCursor.asOf, snapshot.asOf)
    cursor = res.nextCursor
  }
  return ids
}

for (const sort of ['default', 'az', 'newest'] as const) {
  test(`cursor contract ${sort}: pages 1–3 unique and complete`, async () => {
    const catalog = fixtureCatalog()
    const eligibleIds = new Set(
      catalog
        .filter((a) => eligible(a, new Set([...DISCOVER_EXCLUDED_ARTIST_USERNAMES].map((u) => u.toLowerCase()))))
        .map((a) => a.id),
    )
    const ids = await collectAllPages(sort, 3, catalog)
    assert.equal(new Set(ids).size, ids.length, 'no duplicates across pages')
    assert.equal(ids.length, eligibleIds.size, 'every eligible artist once')
    for (const id of ids) assert.ok(eligibleIds.has(id))
  })
}

test('page 2+ RPC args use cursor snapshot not fresh now()', async () => {
  const catalog = fixtureCatalog()
  const supabase = makeMockSupabase(catalog) as never
  const snap = { utcDay: '2026-06-15', asOf: '2026-06-15T12:00:00.000Z' }
  const p1 = await fetchDiscoverArtistsPage(supabase, { sort: 'az', pageSize: 3, snapshot: snap })
  assert.ok(p1.nextCursor)
  const calls: Record<string, unknown>[] = []
  const tracking = {
    rpc(_name: string, params: Record<string, unknown>) {
      calls.push(params)
      return makeMockSupabase(catalog).rpc('list_discover_artists', params)
    },
  } as never
  await fetchDiscoverArtistsPage(tracking, { sort: 'az', pageSize: 3, cursor: p1.nextCursor })
  assert.equal(calls[0]?.p_utc_day, snap.utcDay)
  assert.equal(calls[0]?.p_as_of, snap.asOf)
  const fresh = newDiscoverArtistsSnapshot(new Date('2026-06-16T08:00:00.000Z'))
  assert.notEqual(fresh.utcDay, snap.utcDay)
})

test('midnight rollover: frozen snapshot keeps tier-1 hash order on page 2', async () => {
  const catalog = fixtureCatalog().filter((a) => a.artistVerifiedAt && windowTier(a.artistVerifiedAt, SNAP.asOf) === 1)
  const supabase = makeMockSupabase(catalog) as never
  const p1 = await fetchDiscoverArtistsPage(supabase, { sort: 'default', pageSize: 2, snapshot: SNAP })
  assert.ok(p1.nextCursor)
  const p2 = await fetchDiscoverArtistsPage(supabase, {
    sort: 'default',
    pageSize: 2,
    cursor: p1.nextCursor,
  })
  const row = p1.nextCursor!
  const rebuilt = cursorFromLastRow(
    'default',
    {
      profile_id: row.afterId!,
      username: 'x',
      display_name: null,
      avatar_url: null,
      artist_status: 'active',
      artist_verified_at: row.afterVerifiedAt,
      live_song_count: 0,
      window_tier: row.afterTier!,
      day_hash: row.afterHash!,
      az_sort_key: 'x',
      snapshot_utc_day: SNAP.utcDay,
      snapshot_as_of: SNAP.asOf,
    },
    SNAP,
  )
  assert.equal(rebuilt.utcDay, SNAP.utcDay)
  assert.equal(rebuilt.afterHash, row.afterHash)
  assert.ok(p2.artists.length > 0)
})

test('14-day boundary: frozen as_of keeps tier-0 ahead when wall clock would reclassify', async () => {
  const asOf = '2026-06-15T12:00:00.000Z'
  const snap = { utcDay: '2026-06-15', asOf }
  const verifiedAt = new Date(
    new Date(asOf).getTime() - NEW_SONG_WINDOW_DAYS * 86_400_000 + 1000,
  ).toISOString()
  const catalog: SimArtist[] = [
    {
      id: '00000000-0000-4000-8000-0000000000d1',
      username: 'edge',
      displayName: 'Edge',
      artistVerifiedAt: verifiedAt,
    },
    {
      id: '00000000-0000-4000-8000-0000000000d2',
      username: 'far',
      displayName: 'Far',
      artistVerifiedAt: new Date(new Date(asOf).getTime() - (NEW_SONG_WINDOW_DAYS + 5) * 86_400_000).toISOString(),
    },
  ]
  assert.equal(windowTier(verifiedAt, snap.asOf), 0)
  const later = newDiscoverArtistsSnapshot(
    new Date(new Date(asOf).getTime() + (NEW_SONG_WINDOW_DAYS + 1) * 86_400_000),
  )
  assert.equal(windowTier(verifiedAt, later.asOf), 1, 'wall-clock move would drop artist from tier 0')
  const supabase = makeMockSupabase(catalog) as never
  const p1 = await fetchDiscoverArtistsPage(supabase, { sort: 'default', pageSize: 1, snapshot: snap })
  const p2 = await fetchDiscoverArtistsPage(supabase, {
    sort: 'default',
    pageSize: 1,
    cursor: p1.nextCursor,
  })
  assert.equal(p1.artists[0]?.id, catalog[0].id)
  assert.equal(p2.artists[0]?.id, catalog[1].id)
  assert.equal(p2.snapshot.asOf, snap.asOf)
})

test('identical display names tie-break on profile id (az)', async () => {
  const catalog = fixtureCatalog()
  const ids = await collectAllPages('az', 10, catalog)
  const twins = ids.filter((id) => id.endsWith('007') || id.endsWith('008'))
  assert.equal(twins.length, 2)
  const i7 = ids.indexOf('00000000-0000-4000-8000-000000000007')
  const i8 = ids.indexOf('00000000-0000-4000-8000-000000000008')
  assert.ok(i7 >= 0 && i8 >= 0)
  assert.ok(i7 < i8, 'lower uuid sorts first for same az_key')
})

test('excluded usernames never appear in paginated results', async () => {
  const ids = await collectAllPages('newest', 20, fixtureCatalog())
  assert.ok(!ids.some((id) => id.endsWith('009')))
})