import type { SupabaseClient } from '@supabase/supabase-js'
import { DISCOVER_EXCLUDED_ARTIST_USERNAMES } from '@/lib/discover-artist-roster'
import { NEW_SONG_WINDOW_DAYS } from '@/lib/discovery/new-song-window'
import { stableHash32 } from '@/lib/shorts-shelf-rotation'

export type DiscoverArtistsSort = 'default' | 'az' | 'newest'

export type DiscoverArtistRow = {
  id: string
  username: string
  displayName: string | null
  avatarUrl: string | null
  artistStatus: string
  liveSongCount: number
}

export type DiscoverArtistsSnapshot = {
  utcDay: string
  asOf: string
}

export type DiscoverArtistsKeysetCursor = DiscoverArtistsSnapshot & {
  sort: DiscoverArtistsSort
  afterId: string | null
  afterTier?: number | null
  afterVerifiedAt?: string | null
  afterHash?: number | null
  afterAzKey?: string | null
}

export type ListDiscoverArtistsPage = {
  artists: DiscoverArtistRow[]
  snapshot: DiscoverArtistsSnapshot
  nextCursor: DiscoverArtistsKeysetCursor | null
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
  day_hash: number | string
  az_sort_key: string
  snapshot_utc_day: string
  snapshot_as_of: string
}

export function utcDayKeyFromDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function newDiscoverArtistsSnapshot(now = new Date()): DiscoverArtistsSnapshot {
  return { utcDay: utcDayKeyFromDate(now), asOf: now.toISOString() }
}

export function discoverArtistWindowTier(
  verifiedAt: string | null | undefined,
  asOf: Date,
): 0 | 1 {
  if (!verifiedAt) return 1
  const t = new Date(verifiedAt).getTime()
  if (Number.isNaN(t)) return 1
  const windowStart = asOf.getTime() - NEW_SONG_WINDOW_DAYS * 86_400_000
  if (t >= windowStart && t <= asOf.getTime()) return 0
  return 1
}

export function discoverArtistDayHash(profileId: string, utcDay: string): number {
  return stableHash32(`${profileId}:${utcDay}`)
}

function mapRow(row: RpcRow): DiscoverArtistRow {
  return {
    id: row.profile_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    artistStatus: row.artist_status,
    liveSongCount: row.live_song_count ?? 0,
  }
}

export function cursorFromLastRow(
  sort: DiscoverArtistsSort,
  row: RpcRow,
  snapshot: DiscoverArtistsSnapshot,
): DiscoverArtistsKeysetCursor {
  const base = {
    sort,
    ...snapshot,
    afterId: row.profile_id,
  }
  if (sort === 'az') {
    return { ...base, afterAzKey: row.az_sort_key }
  }
  if (sort === 'newest') {
    return {
      ...base,
      afterVerifiedAt: row.artist_verified_at ?? new Date(0).toISOString(),
    }
  }
  return {
    ...base,
    afterTier: row.window_tier,
    afterVerifiedAt:
      row.window_tier === 0
        ? row.artist_verified_at ?? new Date(0).toISOString()
        : null,
    afterHash:
      row.window_tier === 1
        ? Number(row.day_hash)
        : null,
  }
}

export function assertDiscoverArtistsCursorPair(cursor: DiscoverArtistsKeysetCursor | null): void {
  if (!cursor?.afterId) return
  if (cursor.sort === 'az' && !cursor.afterAzKey) {
    throw new Error('list_discover_artists: az cursor missing afterAzKey')
  }
  if (cursor.sort === 'newest' && !cursor.afterVerifiedAt) {
    throw new Error('list_discover_artists: newest cursor missing afterVerifiedAt')
  }
  if (cursor.sort === 'default') {
    if (cursor.afterTier == null) throw new Error('list_discover_artists: default cursor missing afterTier')
    if (cursor.afterTier === 0 && !cursor.afterVerifiedAt) {
      throw new Error('list_discover_artists: default tier-0 cursor missing afterVerifiedAt')
    }
    if (cursor.afterTier === 1 && cursor.afterHash == null) {
      throw new Error('list_discover_artists: default tier-1 cursor missing afterHash')
    }
  }
}

export async function fetchDiscoverArtistsPage(
  supabase: SupabaseClient,
  options: {
    sort: DiscoverArtistsSort
    pageSize: number
    cursor?: DiscoverArtistsKeysetCursor | null
    snapshot?: DiscoverArtistsSnapshot
  },
): Promise<ListDiscoverArtistsPage> {
  const snapshot = options.cursor
    ? { utcDay: options.cursor.utcDay, asOf: options.cursor.asOf }
    : (options.snapshot ?? newDiscoverArtistsSnapshot())

  const cursor = options.cursor ?? null
  assertDiscoverArtistsCursorPair(cursor)

  const excluded = [...DISCOVER_EXCLUDED_ARTIST_USERNAMES]

  const { data, error } = await supabase.rpc('list_discover_artists', {
    p_sort: options.sort,
    p_page_size: options.pageSize,
    p_excluded_usernames: excluded,
    p_utc_day: snapshot.utcDay,
    p_as_of: snapshot.asOf,
    p_after_tier: cursor?.afterTier ?? null,
    p_after_verified_at: cursor?.afterVerifiedAt ?? null,
    p_after_hash: cursor?.afterHash ?? null,
    p_after_az_key: cursor?.afterAzKey ?? null,
    p_after_id: cursor?.afterId ?? null,
  })

  if (error) {
    throw new Error(`list_discover_artists: ${error.message}`)
  }

  const rows = (data ?? []) as RpcRow[]
  const artists = rows.map(mapRow)
  const nextCursor =
    rows.length >= options.pageSize && rows.length > 0
      ? cursorFromLastRow(options.sort, rows[rows.length - 1], snapshot)
      : null

  return { artists, snapshot, nextCursor }
}