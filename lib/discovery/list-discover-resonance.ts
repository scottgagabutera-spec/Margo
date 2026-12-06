import type { SupabaseClient } from '@supabase/supabase-js'
import type { Post } from '@/hooks/usePosts'
import { resolveCatalogArtworkUrl } from '@/lib/post-artwork'
import { NEW_SONG_WINDOW_DAYS } from '@/lib/discovery/new-song-window'
import { interleaveAdjacentOwners } from '@/lib/discovery/new-song-window'

export type DiscoverResonanceSort = 'default' | 'top' | 'newest'

export type DiscoverResonanceSnapshot = {
  asOf: string
}

export type DiscoverResonanceKeysetCursor = DiscoverResonanceSnapshot & {
  sort: DiscoverResonanceSort
  vibe: string | null
  afterId: string | null
  afterTier?: number | null
  afterResonateCount?: number | null
  afterCreatedAt?: string | null
}

export type ListDiscoverResonancePage = {
  posts: Post[]
  sqlOrderedPosts: Post[]
  snapshot: DiscoverResonanceSnapshot
  nextCursor: DiscoverResonanceKeysetCursor | null
}

type RpcRow = {
  post_id: string
  text: string
  emotion: string | null
  status: string | null
  song_id: string
  song_title: string | null
  artist_name: string | null
  artwork_url: string | null
  snippet_start_sec: number | null
  snippet_end_sec: number | null
  author_profile_id: string | null
  legacy_author_label: string | null
  username: string | null
  display_name: string | null
  avatar_url: string | null
  resonate_count: number
  echo_count: number
  replay_count: number
  created_at: string
  window_tier: number
  snapshot_as_of: string
  linked_audio_url: string | null
  linked_artwork_url: string | null
  linked_is_ai_generated: boolean | null
}

export function newDiscoverResonanceSnapshot(now = new Date()): DiscoverResonanceSnapshot {
  return { asOf: now.toISOString() }
}

export function vibeParamFromChip(selected: string): string | null {
  if (!selected || selected === 'ALL') return null
  return selected
}

export function mapDiscoverResonanceRow(row: RpcRow): Post {
  const linkedArtwork = row.linked_artwork_url ?? null
  return {
    id: row.post_id,
    text: row.text ?? undefined,
    emotion: row.emotion ?? undefined,
    status: row.status ?? undefined,
    knowledge: {
      song: row.song_title ?? undefined,
      artist: row.artist_name ?? undefined,
      artwork: resolveCatalogArtworkUrl(row.artwork_url, { artwork_url: linkedArtwork }),
    },
    username: row.username ?? row.legacy_author_label ?? null,
    authorUid: row.author_profile_id,
    authorAvatarUrl: row.avatar_url,
    authorDisplayName: row.display_name,
    timestamp: row.created_at ? new Date(row.created_at).getTime() : undefined,
    resonates: row.resonate_count ?? 0,
    replies: row.echo_count ?? 0,
    replays: row.replay_count ?? 0,
    songId: row.song_id,
    audioUrl: row.linked_audio_url ?? null,
    snippetStart: row.snippet_start_sec,
    snippetEnd: row.snippet_end_sec,
    isAiGenerated: row.linked_is_ai_generated ?? false,
    catalogArtworkUrl: resolveCatalogArtworkUrl(row.artwork_url, { artwork_url: linkedArtwork }),
  }
}

export function cursorFromLastResonanceRow(
  sort: DiscoverResonanceSort,
  vibe: string | null,
  row: RpcRow,
  snapshot: DiscoverResonanceSnapshot,
): DiscoverResonanceKeysetCursor {
  const base: DiscoverResonanceKeysetCursor = {
    sort,
    vibe,
    ...snapshot,
    afterId: row.post_id,
    afterResonateCount: row.resonate_count,
    afterCreatedAt: row.created_at,
  }
  if (sort === 'newest') {
    return base
  }
  if (sort === 'default') {
    return { ...base, afterTier: row.window_tier }
  }
  return base
}

export function applyResonanceDisplayInterleave(
  sort: DiscoverResonanceSort,
  sqlOrdered: Post[],
): Post[] {
  if (sort !== 'default' || sqlOrdered.length <= 1) return sqlOrdered
  // Authorless posts (no author_profile_id) each own a slot — never group by legacy label.
  return interleaveAdjacentOwners(sqlOrdered, (p) => p.authorUid ?? p.id)
}

export function assertDiscoverResonanceCursor(cursor: DiscoverResonanceKeysetCursor | null): void {
  if (!cursor?.afterId) return
  if (cursor.sort === 'newest') {
    if (!cursor.afterCreatedAt) throw new Error('list_discover_resonance_posts: newest cursor missing created_at')
    return
  }
  if (cursor.afterResonateCount == null || !cursor.afterCreatedAt) {
    throw new Error('list_discover_resonance_posts: rank cursor incomplete')
  }
  if (cursor.sort === 'default' && cursor.afterTier == null) {
    throw new Error('list_discover_resonance_posts: default cursor missing tier')
  }
}

export async function fetchDiscoverResonancePage(
  supabase: SupabaseClient,
  options: {
    sort: DiscoverResonanceSort
    vibe: string | null
    pageSize: number
    cursor?: DiscoverResonanceKeysetCursor | null
    snapshot?: DiscoverResonanceSnapshot
  },
): Promise<ListDiscoverResonancePage> {
  const snapshot = options.cursor
    ? { asOf: options.cursor.asOf }
    : (options.snapshot ?? newDiscoverResonanceSnapshot())

  const vibe = options.cursor?.vibe ?? options.vibe
  const cursor = options.cursor ?? null
  assertDiscoverResonanceCursor(cursor)

  const { data, error } = await supabase.rpc('list_discover_resonance_posts', {
    p_sort: options.sort,
    p_vibe: vibe,
    p_page_size: options.pageSize,
    p_as_of: snapshot.asOf,
    p_after_tier: cursor?.afterTier ?? null,
    p_after_resonate_count: cursor?.afterResonateCount ?? null,
    p_after_created_at: cursor?.afterCreatedAt ?? null,
    p_after_id: cursor?.afterId ?? null,
  })

  if (error) {
    throw new Error(`list_discover_resonance_posts: ${error.message}`)
  }

  const rows = (data ?? []) as RpcRow[]
  const sqlOrderedPosts = rows.map(mapDiscoverResonanceRow)
  const posts = applyResonanceDisplayInterleave(options.sort, sqlOrderedPosts)
  const nextCursor =
    rows.length >= options.pageSize && rows.length > 0
      ? cursorFromLastResonanceRow(options.sort, vibe, rows[rows.length - 1], snapshot)
      : null

  return { posts, sqlOrderedPosts, snapshot, nextCursor }
}

/** Tier helper for tests (matches SQL window using post created_at). */
export function discoverResonanceWindowTier(
  createdAt: string | null | undefined,
  asOf: Date,
): 0 | 1 {
  if (!createdAt) return 1
  const t = new Date(createdAt).getTime()
  if (Number.isNaN(t)) return 1
  const windowStart = asOf.getTime() - NEW_SONG_WINDOW_DAYS * 86_400_000
  if (t >= windowStart && t <= asOf.getTime()) return 0
  return 1
}