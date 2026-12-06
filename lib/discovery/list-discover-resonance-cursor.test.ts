import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyResonanceDisplayInterleave,
  cursorFromLastResonanceRow,
  discoverResonanceWindowTier,
  fetchDiscoverResonancePage,
  type DiscoverResonanceSort,
} from './list-discover-resonance.ts'
import { NEW_SONG_WINDOW_DAYS } from './new-song-window.ts'

type SimPost = {
  id: string
  authorUid: string
  createdAt: string
  resonateCount: number
  emotion: string
  text: string
}

type RpcRow = {
  post_id: string
  text: string
  emotion: string
  status: string
  song_id: string
  song_title: string | null
  artist_name: string | null
  artwork_url: string | null
  snippet_start_sec: null
  snippet_end_sec: null
  author_profile_id: string
  legacy_author_label: string | null
  username: string
  display_name: string | null
  avatar_url: string | null
  resonate_count: number
  echo_count: number
  replay_count: number
  created_at: string
  window_tier: number
  snapshot_as_of: string
  linked_audio_url: null
  linked_artwork_url: null
  linked_is_ai_generated: false
}

function simulateRpc(
  catalog: SimPost[],
  args: {
    sort: DiscoverResonanceSort
    vibe: string | null
    pageSize: number
    asOf: string
    afterTier?: number | null
    afterResonateCount?: number | null
    afterCreatedAt?: string | null
    afterId?: string | null
  },
): RpcRow[] {
  const asOfDate = new Date(args.asOf)
  const vibe = args.vibe?.toUpperCase() ?? null
  const base = catalog
    .filter((p) => p.text && p.emotion)
    .filter((p) => !vibe || vibe === 'ALL' || p.emotion.toUpperCase() === vibe)
    .map((p) => ({
      post_id: p.id,
      text: p.text,
      emotion: p.emotion,
      status: 'active',
      song_id: '00000000-0000-4000-8000-000000000099',
      song_title: 'Song',
      artist_name: 'Artist',
      artwork_url: null,
      snippet_start_sec: null,
      snippet_end_sec: null,
      author_profile_id: p.authorUid,
      legacy_author_label: null,
      username: 'u',
      display_name: null,
      avatar_url: null,
      resonate_count: p.resonateCount,
      echo_count: 0,
      replay_count: 0,
      created_at: p.createdAt,
      window_tier: discoverResonanceWindowTier(p.createdAt, asOfDate),
      snapshot_as_of: args.asOf,
      linked_audio_url: null,
      linked_artwork_url: null,
      linked_is_ai_generated: false as const,
    }))

  const filtered = base.filter((b) => {
    if (!args.afterId) return true
    if (args.sort === 'newest') {
      return (
        args.afterCreatedAt != null
        && (b.created_at < args.afterCreatedAt
          || (b.created_at === args.afterCreatedAt && b.post_id < args.afterId))
      )
    }
    const rc = args.afterResonateCount ?? 0
    const ca = args.afterCreatedAt ?? ''
    if (args.sort === 'top') {
      return (b.resonate_count < rc)
        || (b.resonate_count === rc && b.created_at < ca)
        || (b.resonate_count === rc && b.created_at === ca && b.post_id < args.afterId)
    }
    const tier = args.afterTier ?? 1
    if (b.window_tier > tier) return true
    if (b.window_tier < tier) return false
    return (b.resonate_count < rc)
      || (b.resonate_count === rc && b.created_at < ca)
      || (b.resonate_count === rc && b.created_at === ca && b.post_id < args.afterId)
  })

  const sorted = [...filtered].sort((a, b) => {
    if (args.sort === 'newest') {
      if (a.created_at !== b.created_at) return a.created_at > b.created_at ? -1 : 1
      return a.post_id > b.post_id ? -1 : 1
    }
    if (args.sort === 'default' && a.window_tier !== b.window_tier) return a.window_tier - b.window_tier
    if (a.resonate_count !== b.resonate_count) return b.resonate_count - a.resonate_count
    if (a.created_at !== b.created_at) return a.created_at > b.created_at ? -1 : 1
    return a.post_id > b.post_id ? -1 : 1
  })
  return sorted.slice(0, args.pageSize)
}

function makeMock(catalog: SimPost[]) {
  return {
    rpc(_name: string, params: Record<string, unknown>) {
      const rows = simulateRpc(catalog, {
        sort: params.p_sort as DiscoverResonanceSort,
        vibe: (params.p_vibe as string | null) ?? null,
        pageSize: params.p_page_size as number,
        asOf: params.p_as_of as string,
        afterTier: (params.p_after_tier as number | null) ?? null,
        afterResonateCount: (params.p_after_resonate_count as number | null) ?? null,
        afterCreatedAt: (params.p_after_created_at as string | null) ?? null,
        afterId: (params.p_after_id as string | null) ?? null,
      })
      return Promise.resolve({ data: rows, error: null })
    },
  }
}

const SNAP = { asOf: '2026-06-15T12:00:00.000Z' }

function fixture(): SimPost[] {
  const asOf = SNAP.asOf
  const inside = new Date(new Date(asOf).getTime() - 3 * 86_400_000).toISOString()
  const outside = new Date(new Date(asOf).getTime() - 20 * 86_400_000).toISOString()
  return [
    { id: '00000000-0000-4000-8000-000000000001', authorUid: 'a1', createdAt: inside, resonateCount: 50, emotion: 'HOPE', text: 'one' },
    { id: '00000000-0000-4000-8000-000000000002', authorUid: 'a2', createdAt: inside, resonateCount: 50, emotion: 'HOPE', text: 'two' },
    { id: '00000000-0000-4000-8000-000000000003', authorUid: 'a1', createdAt: inside, resonateCount: 10, emotion: 'JOY', text: 'three' },
    { id: '00000000-0000-4000-8000-000000000004', authorUid: 'a3', createdAt: outside, resonateCount: 100, emotion: 'HOPE', text: 'four' },
    { id: '00000000-0000-4000-8000-000000000005', authorUid: 'a4', createdAt: outside, resonateCount: 0, emotion: 'HOPE', text: 'five' },
    { id: '00000000-0000-4000-8000-000000000006', authorUid: 'a5', createdAt: outside, resonateCount: 0, emotion: 'CALM', text: 'six' },
  ]
}

async function collectAll(sort: DiscoverResonanceSort, vibe: string | null, pageSize: number, catalog: SimPost[]) {
  const supabase = makeMock(catalog) as never
  const sqlIds: string[] = []
  let cursor = null as Awaited<ReturnType<typeof fetchDiscoverResonancePage>>['nextCursor']
  for (let i = 0; i < 10; i++) {
    const res = await fetchDiscoverResonancePage(supabase, {
      sort,
      vibe,
      pageSize,
      cursor: i === 0 ? null : cursor,
      snapshot: i === 0 ? SNAP : undefined,
    })
    sqlIds.push(...res.sqlOrderedPosts.map((p) => p.id))
    if (!res.nextCursor) break
    assert.equal(res.nextCursor.asOf, SNAP.asOf)
    cursor = res.nextCursor
  }
  return sqlIds
}

for (const sort of ['default', 'top', 'newest'] as const) {
  test(`resonance cursor ${sort}: pages 1-3 unique and complete`, async () => {
    const ids = await collectAll(sort, null, 2, fixture())
    assert.equal(new Set(ids).size, ids.length)
    assert.equal(ids.length, fixture().length)
  })
}

test('frozen as_of on page 2', async () => {
  const supabase = makeMock(fixture()) as never
  const p1 = await fetchDiscoverResonancePage(supabase, { sort: 'top', vibe: null, pageSize: 2, snapshot: SNAP })
  const tracking = {
    rpc(_n: string, params: Record<string, unknown>) {
      assert.equal(params.p_as_of, SNAP.asOf)
      return makeMock(fixture()).rpc('list_discover_resonance_posts', params)
    },
  } as never
  await fetchDiscoverResonancePage(tracking, { sort: 'top', vibe: null, pageSize: 2, cursor: p1.nextCursor })
})

test('14-day tier boundary frozen by as_of', async () => {
  const asOf = SNAP.asOf
  const boundary = new Date(new Date(asOf).getTime() - NEW_SONG_WINDOW_DAYS * 86_400_000 + 1000).toISOString()
  const catalog: SimPost[] = [
    { id: '00000000-0000-4000-8000-0000000000a1', authorUid: 'b1', createdAt: boundary, resonateCount: 1, emotion: 'HOPE', text: 'in' },
    { id: '00000000-0000-4000-8000-0000000000a2', authorUid: 'b2', createdAt: new Date(new Date(asOf).getTime() - (NEW_SONG_WINDOW_DAYS + 2) * 86_400_000).toISOString(), resonateCount: 99, emotion: 'HOPE', text: 'out' },
  ]
  const ids = await collectAll('default', null, 1, catalog)
  assert.equal(ids[0], catalog[0].id)
})

test('vibe filter', async () => {
  const ids = await collectAll('top', 'HOPE', 10, fixture())
  assert.ok(ids.every((id) => fixture().find((p) => p.id === id)?.emotion === 'HOPE'))
})

test('zero resonate tail included', async () => {
  const ids = await collectAll('top', null, 10, fixture())
  assert.ok(ids.includes(fixture()[4].id))
})

test('tie on count uses id desc', async () => {
  const ids = await collectAll('top', null, 10, fixture())
  const i1 = ids.indexOf(fixture()[0].id)
  const i2 = ids.indexOf(fixture()[1].id)
  assert.ok(i1 >= 0 && i2 >= 0)
  assert.ok(i2 < i1, 'higher uuid first when count and created_at tie')
})

test('default interleave display only; cursor from sql order', async () => {
  const catalog = fixture()
  const supabase = makeMock(catalog) as never
  const page = await fetchDiscoverResonancePage(supabase, { sort: 'default', vibe: null, pageSize: 6, snapshot: SNAP })
  const sqlIds = page.sqlOrderedPosts.map((p) => p.id)
  const displayIds = page.posts.map((p) => p.id)
  assert.equal(new Set(displayIds).size, displayIds.length)
  assert.deepEqual(new Set(displayIds), new Set(sqlIds))
  const interleaved = applyResonanceDisplayInterleave('default', page.sqlOrderedPosts as never)
  if (interleaved.map((p) => p.authorUid).join(',') !== page.sqlOrderedPosts.map((p) => p.authorUid).join(',')) {
    assert.notDeepEqual(interleaved.map((p) => p.id), sqlIds)
  }
  const lastRow = simulateRpc(catalog, { sort: 'default', vibe: null, pageSize: 6, asOf: SNAP.asOf })[5]
  const cursor = cursorFromLastResonanceRow('default', null, lastRow, SNAP)
  assert.equal(cursor.afterId, lastRow.post_id)
  assert.equal(cursor.afterTier, lastRow.window_tier)
})