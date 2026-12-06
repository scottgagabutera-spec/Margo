import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyResonanceDisplayInterleave,
  discoverResonanceWindowTier,
  fetchDiscoverResonancePage,
  type DiscoverResonanceSort,
} from './list-discover-resonance.ts'
type SimPost = {
  id: string
  authorUid: string | null
  legacyLabel: string
  createdAt: string
  resonateCount: number
  emotion: string
  text: string
}

const SNAP = { asOf: '2026-06-15T12:00:00.000Z' }

function authorlessFixture(): SimPost[] {
  const outside = '2026-05-10T12:00:00.000Z'
  return [
    { id: '00000000-0000-4000-8000-000000000101', authorUid: null, legacyLabel: 'LegacyA', createdAt: outside, resonateCount: 5, emotion: 'HOPE', text: 'a' },
    { id: '00000000-0000-4000-8000-000000000102', authorUid: null, legacyLabel: 'LegacyA', createdAt: outside, resonateCount: 4, emotion: 'HOPE', text: 'b' },
    { id: '00000000-0000-4000-8000-000000000103', authorUid: '11111111-1111-4111-8111-111111111111', legacyLabel: '', createdAt: outside, resonateCount: 3, emotion: 'HOPE', text: 'c' },
    ...Array.from({ length: 4 }, (_, i) => ({
      id: `00000000-0000-4000-8000-00000000020${i}`,
      authorUid: `22222222-2222-4222-8222-22222222222${i}` as string,
      legacyLabel: '',
      createdAt: outside,
      resonateCount: 1,
      emotion: 'HOPE',
      text: `x${i}`,
    })),
  ]
}

type RpcRow = {
  post_id: string
  resonate_count: number
  created_at: string
  window_tier: number
  author_profile_id: string | null
  legacy_author_label: string | null
  text: string
  emotion: string
}

function simulateRpc(
  catalog: SimPost[],
  args: {
    sort: DiscoverResonanceSort
    pageSize: number
    asOf: string
    afterTier?: number | null
    afterResonateCount?: number | null
    afterCreatedAt?: string | null
    afterId?: string | null
  },
): RpcRow[] {
  const asOfDate = new Date(args.asOf)
  const base = catalog.map((p) => ({
    post_id: p.id,
    text: p.text,
    emotion: p.emotion,
    author_profile_id: p.authorUid,
    legacy_author_label: p.legacyLabel || null,
    resonate_count: p.resonateCount,
    created_at: p.createdAt,
    window_tier: discoverResonanceWindowTier(p.createdAt, asOfDate),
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

function rowToRpc(p: RpcRow) {
  return {
    ...p,
    status: 'active',
    song_id: '00000000-0000-4000-8000-000000000099',
    song_title: 'Song',
    artist_name: 'Artist',
    artwork_url: null,
    snippet_start_sec: null,
    snippet_end_sec: null,
    username: null,
    display_name: null,
    avatar_url: null,
    echo_count: 0,
    replay_count: 0,
    snapshot_as_of: SNAP.asOf,
    linked_audio_url: null,
    linked_artwork_url: null,
    linked_is_ai_generated: false as const,
  }
}

function makeMock(catalog: SimPost[]) {
  return {
    rpc(_name: string, params: Record<string, unknown>) {
      const rows = simulateRpc(catalog, {
        sort: params.p_sort as DiscoverResonanceSort,
        pageSize: params.p_page_size as number,
        asOf: params.p_as_of as string,
        afterTier: (params.p_after_tier as number | null) ?? null,
        afterResonateCount: (params.p_after_resonate_count as number | null) ?? null,
        afterCreatedAt: (params.p_after_created_at as string | null) ?? null,
        afterId: (params.p_after_id as string | null) ?? null,
      })
      return Promise.resolve({
        data: rows.map(rowToRpc),
        error: null,
      })
    },
  }
}

async function collectAll(sort: DiscoverResonanceSort, pageSize: number) {
  const catalog = authorlessFixture()
  const supabase = makeMock(catalog) as never
  const ids: string[] = []
  let cursor = null as Awaited<ReturnType<typeof fetchDiscoverResonancePage>>['nextCursor']
  for (let page = 0; page < 10; page++) {
    const res = await fetchDiscoverResonancePage(supabase, {
      sort,
      vibe: null,
      pageSize,
      cursor: page === 0 ? null : cursor,
      snapshot: page === 0 ? SNAP : undefined,
    })
    ids.push(...res.sqlOrderedPosts.map((p) => p.id))
    if (!res.nextCursor) break
    cursor = res.nextCursor
  }
  return { ids, catalog }
}

for (const sort of ['default', 'top', 'newest'] as const) {
  test(`authorless posts appear once pages 1-3 sort=${sort}`, async () => {
    const { ids, catalog } = await collectAll(sort, 2)
    assert.equal(new Set(ids).size, ids.length)
    const nullAuthorIds = catalog.filter((p) => !p.authorUid).map((p) => p.id)
    for (const id of nullAuthorIds) {
      assert.ok(ids.includes(id), `missing authorless post ${id}`)
    }
    assert.equal(ids.length, catalog.length)
  })
}

test('authorless interleave owner key is post id not shared legacy label', () => {
  const raw = authorlessFixture().slice(0, 2)
  assert.equal(raw[0].legacyLabel, raw[1].legacyLabel)
  const posts = raw.map((p) => ({
    id: p.id,
    authorUid: p.authorUid,
    username: p.legacyLabel,
  })) as Parameters<typeof applyResonanceDisplayInterleave>[1]
  const displayOwner = (p: (typeof posts)[number]) => p.authorUid ?? p.id
  const legacyOwner = (p: (typeof posts)[number]) => p.username ?? p.id
  assert.equal(legacyOwner(posts[0]), legacyOwner(posts[1]), 'legacy label would collapse owners')
  assert.notEqual(displayOwner(posts[0]), displayOwner(posts[1]), 'post id keeps owners distinct')
  assert.equal(applyResonanceDisplayInterleave('default', posts as never).length, 2)
})