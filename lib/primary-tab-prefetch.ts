/**
 * Intention-warm cache for primary tabs.
 * Fetches data without mounting panes or enabling Realtime (Phase 1.5–2 fence).
 */
import { createClient } from '@/lib/supabase/client'
import type { Post } from '@/hooks/usePosts'
import type { Song } from '@/hooks/useSongs'
import { mapPostLinesRows } from '@/lib/post-lines'
import { resolveCatalogArtworkUrl } from '@/lib/post-artwork'
import type { CatalogLyricAtom } from '@/lib/catalog-lyric-unit'
import { warmProfile } from '@/lib/profile-warm'
import { embedProfile, resolvePublicArtistCredit } from '@/lib/artist-identity'
import { parseAtmosphere, SONG_POST_EMBED, type AtmosphereId } from '@/lib/atmosphere'
import { isMomentsCurationClientEnabled } from '@/lib/moments/curation-config'
import { applyPostContentRemoved } from '@/lib/post-content-removed'
import type { CuratedMomentStored } from '@/lib/moments/curated-types'
import { bindFeedPostsCache, evictFeedPostFromCache, filterOutDeletedPosts } from '@/lib/feed-post-evict'
import { DISCOVER_HOME_BATCH } from '@/lib/discover-home-batch'
import {
  ELIGIBLE_SONG_MOMENTS_PAGE_SIZE,
  fetchEligibleSongMomentsKeysetPage,
  fetchEligibleSongMomentsPool,
} from '@/lib/eligible-song-moments-pool'
import {
  PROFILE_AUTHOR_POST_LIMIT,
  PROFILE_AUTHOR_POST_OLDER_SIZE,
} from '@/lib/profile-author-posts-constants'

const supabase = createClient()

export const PRIMARY_TAB_STALE_MS = 60_000

export type { LyricMomentRow } from '@/lib/lyric-moment-row'
import type { LyricMomentRow } from '@/lib/lyric-moment-row'

// ── Posts (Feed / Discover resonance) ────────────────────────────────

const POST_SELECT = `
  id,
  text,
  emotion,
  status,
  song_id,
  song_title,
  artist_name,
  artwork_url,
  youtube_video_id,
  youtube_title,
  youtube_thumbnail,
  youtube_channel,
  youtube_url,
  legacy_author_label,
  author_profile_id,
  created_at,
  content_removed_at,
  snippet_start_sec,
  snippet_end_sec,
  profiles:author_profile_id ( username, display_name, avatar_url ),
  post_stats ( resonate_count, echo_count, replay_count ),
  songs:song_id ( ${SONG_POST_EMBED} ),
  post_lines (
    id,
    position,
    text,
    song_id,
    song_title,
    artist_name,
    artwork_url,
    snippet_start_sec,
    snippet_end_sec,
    source,
    songs:song_id ( ${SONG_POST_EMBED} )
  )
`

export function mapPostRow(row: any): Post {
  const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
  const stats = Array.isArray(row.post_stats) ? row.post_stats[0] : row.post_stats
  const linkedSong = Array.isArray(row.songs) ? row.songs[0] : row.songs

  return applyPostContentRemoved({
    id: row.id,
    text: row.text ?? undefined,
    emotion: row.emotion ?? undefined,
    status: row.status ?? undefined,
    knowledge: (row.song_title || row.artist_name || row.artwork_url || linkedSong?.artwork_url || row.song_id)
      ? {
          song: row.song_title ?? linkedSong?.title ?? undefined,
          artist: row.artist_name ?? linkedSong?.artist_display_name ?? undefined,
          artwork: resolveCatalogArtworkUrl(row.artwork_url, linkedSong),
        }
      : undefined,
    youtubeMeta: row.youtube_video_id
      ? {
          videoId: row.youtube_video_id,
          title: row.youtube_title,
          thumbnail: row.youtube_thumbnail,
          thumbnailSm: row.youtube_thumbnail,
          channel: row.youtube_channel,
          youtubeUrl: row.youtube_url,
          embedUrl: `https://www.youtube.com/embed/${row.youtube_video_id}`,
        }
      : null,
    username: profile?.username ?? row.legacy_author_label ?? null,
    authorUid: row.author_profile_id ?? null,
    authorAvatarUrl: profile?.avatar_url ?? null,
    authorDisplayName: profile?.display_name ?? null,
    timestamp: row.created_at ? new Date(row.created_at).getTime() : undefined,
    resonates: stats?.resonate_count ?? 0,
    replies: stats?.echo_count ?? 0,
    replays: stats?.replay_count ?? 0,
    songId: row.song_id ?? null,
    audioUrl: linkedSong?.audio_url ?? null,
    snippetStart: row.snippet_start_sec ?? null,
    snippetEnd: row.snippet_end_sec ?? null,
    isAiGenerated: linkedSong?.is_ai_generated ?? false,
    atmosphere: parseAtmosphere(linkedSong?.atmosphere),
    catalogArtworkUrl: resolveCatalogArtworkUrl(row.artwork_url, linkedSong),
    lines: mapPostLinesRows(row.post_lines, resolveCatalogArtworkUrl(row.artwork_url, linkedSong)),
    contentRemovedAt: row.content_removed_at ?? null,
  })
}

type CacheEntry<T> = {
  data: T | null
  loadedAt: number
  inflight: Promise<T> | null
}

const postsCache: CacheEntry<Post[]> = { data: null, loadedAt: 0, inflight: null }
bindFeedPostsCache(postsCache)
export { evictFeedPostFromCache }

/** Initial feed mount + scroll / Realtime (full page). */
export const FEED_PAGE_SIZE = 200
export const FEED_OLDER_PAGE_SIZE = 40
/** Cross-tab prefetch only — does not populate the feed cache shown on /feed. */
export const FEED_WARM_PREFETCH_SIZE = 40

const postsPrefetchCache: CacheEntry<Post[]> = { data: null, loadedAt: 0, inflight: null }

async function fetchFeedPostsWithLimit(limit: number): Promise<Post[]> {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .is('parent_post_id', null)
    .is('content_removed_at', null)
    .not('status', 'in', '("hidden","private","sent")')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('fetchFeedPosts: failed', error)
    return []
  }
  return filterOutDeletedPosts((data ?? []).map(mapPostRow))
}

export async function fetchFeedPosts(): Promise<Post[]> {
  return fetchFeedPostsWithLimit(FEED_PAGE_SIZE)
}

/** Profile surface — scoped author feed without global warmFeedPosts / posts Realtime. */
export async function fetchProfileAuthorPosts(authorId: string): Promise<Post[]> {
  return fetchProfileAuthorPostsWithLimit(authorId, PROFILE_AUTHOR_POST_LIMIT)
}

async function fetchProfileAuthorPostsWithLimit(authorId: string, limit: number): Promise<Post[]> {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('author_profile_id', authorId)
    .is('parent_post_id', null)
    .is('content_removed_at', null)
    .not('status', 'in', '("hidden","private","sent")')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('fetchProfileAuthorPosts: failed', error)
    return []
  }
  return filterOutDeletedPosts((data ?? []).map(mapPostRow))
}

export async function fetchProfileAuthorPostsOlder(
  authorId: string,
  beforeCreatedAtIso: string,
): Promise<Post[]> {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('author_profile_id', authorId)
    .is('parent_post_id', null)
    .is('content_removed_at', null)
    .not('status', 'in', '("hidden","private","sent")')
    .lt('created_at', beforeCreatedAtIso)
    .order('created_at', { ascending: false })
    .limit(PROFILE_AUTHOR_POST_OLDER_SIZE)

  if (error) {
    console.error('fetchProfileAuthorPostsOlder: failed', error)
    return []
  }
  return filterOutDeletedPosts((data ?? []).map(mapPostRow))
}

/** Older page for feed “ocean” — cursor is ISO timestamp strictly before the oldest visible post. */
export async function fetchFeedPostsOlder(beforeCreatedAtIso: string): Promise<Post[]> {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .is('parent_post_id', null)
    .is('content_removed_at', null)
    .not('status', 'in', '("hidden","private","sent")')
    .lt('created_at', beforeCreatedAtIso)
    .order('created_at', { ascending: false })
    .limit(FEED_OLDER_PAGE_SIZE)

  if (error) {
    console.error('fetchFeedPostsOlder: failed', error)
    return []
  }
  return filterOutDeletedPosts((data ?? []).map(mapPostRow))
}

export function peekFeedPostsCache(): { data: Post[]; loadedAt: number } | null {
  if (!postsCache.data || postsCache.data.length === 0) return null
  return { data: postsCache.data, loadedAt: postsCache.loadedAt }
}

/** Deduped fetch; safe to call from hover/touch before the tab mounts. */
export function warmFeedPosts(opts?: { force?: boolean }): Promise<Post[]> {
  const force = opts?.force === true
  const fresh =
    postsCache.data &&
    Date.now() - postsCache.loadedAt <= PRIMARY_TAB_STALE_MS
  if (!force && fresh && postsCache.data) {
    return Promise.resolve(postsCache.data)
  }
  if (!force && postsCache.inflight) return postsCache.inflight

  const p = fetchFeedPosts().then((rows) => {
    if (rows.length === 0 && postsCache.data && postsCache.data.length > 0) {
      postsCache.inflight = null
      return postsCache.data
    }
    const filtered = filterOutDeletedPosts(rows)
    postsCache.data = filtered
    postsCache.loadedAt = Date.now()
    postsCache.inflight = null
    return filtered
  }).catch((err) => {
    postsCache.inflight = null
    throw err
  })
  postsCache.inflight = p
  return p
}

/**
 * Lighter cross-tab warm (Discover / You / profile peek). Uses a separate cache so
 * /feed still loads FEED_PAGE_SIZE (200) on first paint via warmFeedPosts / usePosts.
 */
export function warmFeedPostsPrefetch(opts?: { force?: boolean }): Promise<Post[]> {
  const force = opts?.force === true
  const fresh =
    postsPrefetchCache.data &&
    Date.now() - postsPrefetchCache.loadedAt <= PRIMARY_TAB_STALE_MS
  if (!force && fresh && postsPrefetchCache.data) {
    return Promise.resolve(postsPrefetchCache.data)
  }
  if (!force && postsPrefetchCache.inflight) return postsPrefetchCache.inflight

  const p = fetchFeedPostsWithLimit(FEED_WARM_PREFETCH_SIZE)
    .then((rows) => {
      postsPrefetchCache.data = rows
      postsPrefetchCache.loadedAt = Date.now()
      postsPrefetchCache.inflight = null
      return rows
    })
    .catch((err) => {
      postsPrefetchCache.inflight = null
      console.warn('[prefetch] warmFeedPostsPrefetch failed', err)
      return [] as Post[]
    })
  postsPrefetchCache.inflight = p
  return p
}

// ── Songs catalog (light — no lyric_lines) ───────────────────────────

const SONGS_SELECT_LIGHT = `
  id, title, artist_display_name, artwork_url, audio_url, description,
  status, coming_soon_label, order, youtube_url, spotify_url,
  apple_music_url, soundcloud_url, audiomack_url, boomplay_url,
  duration_sec, created_at, is_ai_generated, atmosphere,
  song_stats ( plays, resonate_count, lyric_uses ),
  profiles!owner_profile_id ( username, display_name )
`

interface RawSongRow {
  id: string
  title: string
  artist_display_name: string
  artwork_url: string | null
  audio_url: string | null
  description: string | null
  status: string
  coming_soon_label: string | null
  order: number | null
  youtube_url: string | null
  spotify_url: string | null
  apple_music_url: string | null
  soundcloud_url: string | null
  audiomack_url: string | null
  boomplay_url: string | null
  duration_sec: number | null
  created_at: string
  is_ai_generated: boolean
  atmosphere: string | null
  song_stats: { plays: number; resonate_count: number; lyric_uses: number }[] | null
  profiles?: { username?: string | null; display_name?: string | null } | { username?: string | null; display_name?: string | null }[] | null
}

export function transformSongRowLight(row: RawSongRow): Song {
  const stats = row.song_stats?.[0]
  const profile = embedProfile(row.profiles)
  return {
    id: row.id,
    title: row.title,
    artist: resolvePublicArtistCredit({
      artistDisplayName: row.artist_display_name,
      ownerDisplayName: profile.display_name,
      ownerUsername: profile.username,
    }),
    artwork: row.artwork_url,
    audioUrl: row.audio_url,
    description: row.description,
    status: row.status,
    comingSoonLabel: row.coming_soon_label,
    order: row.order,
    youtubeUrl: row.youtube_url,
    spotifyUrl: row.spotify_url,
    appleMusicUrl: row.apple_music_url,
    soundcloudUrl: row.soundcloud_url,
    audiomackUrl: row.audiomack_url,
    boomplayUrl: row.boomplay_url,
    durationSec: row.duration_sec,
    plays: stats?.plays ?? 0,
    resonates: stats?.resonate_count ?? 0,
    lyricUses: stats?.lyric_uses ?? 0,
    createdAt: row.created_at,
    isAiGenerated: row.is_ai_generated ?? false,
    atmosphere: parseAtmosphere(row.atmosphere),
    lyricLines: [],
  }
}

const songsCache: CacheEntry<Song[]> = { data: null, loadedAt: 0, inflight: null }

type DiscoverSongsCache = CacheEntry<Song[]> & {
  cursorCreatedAt: string | null
  cursorId: string | null
  hasMore: boolean
}

const songsDiscoverCache: DiscoverSongsCache = {
  data: null,
  loadedAt: 0,
  inflight: null,
  cursorCreatedAt: null,
  cursorId: null,
  hasMore: true,
}

export async function fetchSongsLight(): Promise<Song[]> {
  const { data, error } = await supabase
    .from('songs')
    .select(SONGS_SELECT_LIGHT)
    .is('deleted_at', null)
    .not('status', 'eq', 'hidden')
    .not('status', 'eq', 'archived')
    .order('order', { ascending: true, nullsFirst: false })

  if (error) {
    console.error('fetchSongsLight: failed', error)
    return []
  }
  return ((data as unknown as RawSongRow[]) || []).map(transformSongRowLight)
}

export async function fetchSongsLightBatch(offset: number, limit: number): Promise<Song[]> {
  const { data, error } = await supabase
    .from('songs')
    .select(SONGS_SELECT_LIGHT)
    .is('deleted_at', null)
    .not('status', 'eq', 'hidden')
    .not('status', 'eq', 'archived')
    .order('order', { ascending: true, nullsFirst: false })
    .range(offset, offset + limit - 1)

  if (error) {
    console.error('fetchSongsLightBatch: failed', error)
    return []
  }
  return ((data as unknown as RawSongRow[]) || []).map(transformSongRowLight)
}

/** Discover home: newest live songs first (keyset, no legacy order). */
export async function fetchSongsDiscoverHomeBatch(
  afterCreatedAt: string | null,
  afterId: string | null,
  limit: number,
): Promise<Song[]> {
  let query = supabase
    .from('songs')
    .select(SONGS_SELECT_LIGHT)
    .is('deleted_at', null)
    .not('status', 'eq', 'hidden')
    .not('status', 'eq', 'archived')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit)

  if (afterCreatedAt != null && afterId != null) {
    query = query.or(
      `and(created_at.lt.${afterCreatedAt}),and(created_at.eq.${afterCreatedAt},id.lt.${afterId})`,
    )
  }

  const { data, error } = await query
  if (error) {
    console.error('fetchSongsDiscoverHomeBatch: failed', error)
    return []
  }
  return ((data as unknown as RawSongRow[]) || []).map(transformSongRowLight)
}

export function peekSongsDiscoverCache(): { data: Song[]; loadedAt: number; hasMore: boolean } | null {
  if (!songsDiscoverCache.data) return null
  return {
    data: songsDiscoverCache.data,
    loadedAt: songsDiscoverCache.loadedAt,
    hasMore: songsDiscoverCache.hasMore,
  }
}

export function warmSongsDiscoverHome(opts?: { force?: boolean }): Promise<Song[]> {
  const force = opts?.force === true
  const fresh =
    songsDiscoverCache.data &&
    Date.now() - songsDiscoverCache.loadedAt <= PRIMARY_TAB_STALE_MS
  if (!force && fresh && songsDiscoverCache.data) {
    return Promise.resolve(songsDiscoverCache.data)
  }
  if (!force && songsDiscoverCache.inflight) return songsDiscoverCache.inflight

  const p = fetchSongsDiscoverHomeBatch(null, null, DISCOVER_HOME_BATCH).then((rows) => {
    songsDiscoverCache.data = rows
    const last = rows[rows.length - 1]
    songsDiscoverCache.cursorCreatedAt = last?.createdAt ?? null
    songsDiscoverCache.cursorId = last?.id ?? null
    songsDiscoverCache.hasMore = rows.length >= DISCOVER_HOME_BATCH
    songsDiscoverCache.loadedAt = Date.now()
    songsDiscoverCache.inflight = null
    return rows
  }).catch((err) => {
    songsDiscoverCache.inflight = null
    throw err
  })
  songsDiscoverCache.inflight = p
  return p
}

export function loadMoreSongsDiscoverHome(): Promise<Song[]> {
  if (!songsDiscoverCache.hasMore && songsDiscoverCache.data) {
    return Promise.resolve(songsDiscoverCache.data)
  }
  if (songsDiscoverCache.inflight) return songsDiscoverCache.inflight
  const p = fetchSongsDiscoverHomeBatch(
    songsDiscoverCache.cursorCreatedAt,
    songsDiscoverCache.cursorId,
    DISCOVER_HOME_BATCH,
  ).then((rows) => {
    const prev = songsDiscoverCache.data || []
    songsDiscoverCache.hasMore = rows.length >= DISCOVER_HOME_BATCH
    songsDiscoverCache.data = [...prev, ...rows]
    const last = rows[rows.length - 1]
    if (last) {
      songsDiscoverCache.cursorCreatedAt = last.createdAt ?? null
      songsDiscoverCache.cursorId = last.id
    }
    songsDiscoverCache.loadedAt = Date.now()
    songsDiscoverCache.inflight = null
    return songsDiscoverCache.data
  }).catch((err) => {
    songsDiscoverCache.inflight = null
    throw err
  })
  songsDiscoverCache.inflight = p
  return p
}

export function peekSongsCache(): { data: Song[]; loadedAt: number } | null {
  if (!songsCache.data) return null
  return { data: songsCache.data, loadedAt: songsCache.loadedAt }
}

export function warmSongs(opts?: { force?: boolean }): Promise<Song[]> {
  const force = opts?.force === true
  const fresh =
    songsCache.data &&
    Date.now() - songsCache.loadedAt <= PRIMARY_TAB_STALE_MS
  if (!force && fresh && songsCache.data) {
    return Promise.resolve(songsCache.data)
  }
  if (songsCache.inflight) return songsCache.inflight

  const p = fetchSongsLight().then((rows) => {
    songsCache.data = rows
    songsCache.loadedAt = Date.now()
    songsCache.inflight = null
    return rows
  }).catch((err) => {
    songsCache.inflight = null
    throw err
  })
  songsCache.inflight = p
  return p
}

// ── Vibed lyric moments (Discover phase 2) ───────────────────────────

const momentsCache: CacheEntry<LyricMomentRow[]> = { data: null, loadedAt: 0, inflight: null }
const momentsFeedShortsCache: CacheEntry<LyricMomentRow[]> = { data: null, loadedAt: 0, inflight: null }
/** Full catalog lines for songs that have ≥1 vibed moment (window expansion). */
const momentsAtomsCache: CacheEntry<Record<string, CatalogLyricAtom[]>> = {
  data: null,
  loadedAt: 0,
  inflight: null,
}

const curatedMomentsCache: CacheEntry<Record<string, CuratedMomentStored[]>> = {
  data: null,
  loadedAt: 0,
  inflight: null,
}

async function fetchCuratedMomentsBySong(): Promise<Record<string, CuratedMomentStored[]>> {
  if (!isMomentsCurationClientEnabled()) return {}
  const { data, error } = await supabase
    .from('song_curated_moments')
    .select('song_id, moments')
  if (error) {
    console.warn('fetchCuratedMomentsBySong: failed (table missing or RLS)', error.message)
    return {}
  }
  const out: Record<string, CuratedMomentStored[]> = {}
  for (const row of data || []) {
    const moments = row.moments as CuratedMomentStored[]
    if (Array.isArray(moments) && moments.length > 0) {
      out[row.song_id as string] = moments
    }
  }
  return out
}

type DiscoverMomentsCache = CacheEntry<LyricMomentRow[]> & {
  cursorCreatedAt: string | null
  cursorId: string | null
  hasMore: boolean
}

const momentsDiscoverCache: DiscoverMomentsCache = {
  data: null,
  loadedAt: 0,
  inflight: null,
  cursorCreatedAt: null,
  cursorId: null,
  hasMore: true,
}

function mergeEligibleAtomsIntoCache(atomsBySong: Record<string, CatalogLyricAtom[]>): void {
  if (Object.keys(atomsBySong).length === 0) return
  momentsAtomsCache.data = { ...(momentsAtomsCache.data || {}), ...atomsBySong }
  momentsAtomsCache.loadedAt = Date.now()
}

async function loadEligibleMomentKeysetPage(
  afterCreatedAt: string | null,
  afterId: string | null,
  onlyShorts: boolean,
): Promise<{ rows: LyricMomentRow[]; hasMore: boolean; cursorCreatedAt: string | null; cursorId: string | null }> {
  const page = await fetchEligibleSongMomentsKeysetPage({
    onlyShorts,
    afterCreatedAt,
    afterId,
  })
  mergeEligibleAtomsIntoCache(page.atomsBySong)
  const last = page.picks[page.picks.length - 1]
  return {
    rows: page.rows,
    hasMore: page.picks.length >= ELIGIBLE_SONG_MOMENTS_PAGE_SIZE,
    cursorCreatedAt: last?.createdAt ?? null,
    cursorId: last?.songId ?? null,
  }
}

export function peekMomentsDiscoverCache(): {
  data: LyricMomentRow[]
  loadedAt: number
  hasMore: boolean
} | null {
  if (!momentsDiscoverCache.data) return null
  return {
    data: momentsDiscoverCache.data,
    loadedAt: momentsDiscoverCache.loadedAt,
    hasMore: momentsDiscoverCache.hasMore,
  }
}

export function warmLyricMomentsDiscoverHome(opts?: { force?: boolean }): Promise<LyricMomentRow[]> {
  const force = opts?.force === true
  const fresh =
    momentsDiscoverCache.data &&
    Date.now() - momentsDiscoverCache.loadedAt <= PRIMARY_TAB_STALE_MS
  if (!force && fresh && momentsDiscoverCache.data) {
    return Promise.resolve(momentsDiscoverCache.data)
  }
  if (!force && momentsDiscoverCache.inflight) return momentsDiscoverCache.inflight

  const p = loadEligibleMomentKeysetPage(null, null, false).then(({ rows, hasMore, cursorCreatedAt, cursorId }) => {
    momentsDiscoverCache.data = rows
    momentsDiscoverCache.cursorCreatedAt = cursorCreatedAt
    momentsDiscoverCache.cursorId = cursorId
    momentsDiscoverCache.hasMore = hasMore
    momentsDiscoverCache.loadedAt = Date.now()
    momentsDiscoverCache.inflight = null
    return rows
  }).catch((err) => {
    momentsDiscoverCache.inflight = null
    throw err
  })
  momentsDiscoverCache.inflight = p
  return p
}

export function loadMoreLyricMomentsDiscoverHome(): Promise<LyricMomentRow[]> {
  if (!momentsDiscoverCache.hasMore && momentsDiscoverCache.data) {
    return Promise.resolve(momentsDiscoverCache.data)
  }
  if (momentsDiscoverCache.inflight) return momentsDiscoverCache.inflight
  const p = loadEligibleMomentKeysetPage(
    momentsDiscoverCache.cursorCreatedAt,
    momentsDiscoverCache.cursorId,
    false,
  ).then(({ rows, hasMore, cursorCreatedAt, cursorId }) => {
    const prev = momentsDiscoverCache.data || []
    momentsDiscoverCache.hasMore = hasMore
    momentsDiscoverCache.data = [...prev, ...rows]
    momentsDiscoverCache.cursorCreatedAt = cursorCreatedAt
    momentsDiscoverCache.cursorId = cursorId
    momentsDiscoverCache.loadedAt = Date.now()
    momentsDiscoverCache.inflight = null
    return momentsDiscoverCache.data
  }).catch((err) => {
    momentsDiscoverCache.inflight = null
    throw err
  })
  momentsDiscoverCache.inflight = p
  return p
}

/** Full eligible song-level moment pool (one row per song, UTC-day pick). */
export async function fetchEligibleLyricMomentsForCatalog(options: {
  onlyShorts: boolean
}): Promise<LyricMomentRow[]> {
  const pool = await fetchEligibleSongMomentsPool({ onlyShorts: options.onlyShorts })
  mergeEligibleAtomsIntoCache(pool.atomsBySong)
  return pool.rows
}

export function peekMomentsCache(): { data: LyricMomentRow[]; loadedAt: number } | null {
  if (!momentsCache.data) return null
  return { data: momentsCache.data, loadedAt: momentsCache.loadedAt }
}

export function peekMomentsSongAtoms(): Record<string, CatalogLyricAtom[]> | null {
  if (!momentsAtomsCache.data) return null
  return momentsAtomsCache.data
}

export function peekCuratedMomentsBySong(): Record<string, CuratedMomentStored[]> | null {
  if (!curatedMomentsCache.data) return null
  return curatedMomentsCache.data
}

export function warmLyricMoments(opts?: { force?: boolean }): Promise<LyricMomentRow[]> {
  const force = opts?.force === true
  const fresh =
    momentsCache.data &&
    momentsAtomsCache.data &&
    Date.now() - momentsCache.loadedAt <= PRIMARY_TAB_STALE_MS
  if (!force && fresh && momentsCache.data) {
    return Promise.resolve(momentsCache.data)
  }
  if (momentsCache.inflight) return momentsCache.inflight

  const p = fetchEligibleLyricMomentsForCatalog({ onlyShorts: false }).then(async (rows) => {
    momentsCache.data = rows
    momentsCache.loadedAt = Date.now()
    momentsCache.inflight = null
    if (isMomentsCurationClientEnabled()) {
      curatedMomentsCache.inflight = fetchCuratedMomentsBySong()
        .then((curated) => {
          curatedMomentsCache.data = curated
          curatedMomentsCache.loadedAt = Date.now()
          curatedMomentsCache.inflight = null
          return curated
        })
        .catch(() => {
          curatedMomentsCache.data = {}
          curatedMomentsCache.inflight = null
          return {}
        })
      await curatedMomentsCache.inflight
    }
    return rows
  }).catch((err) => {
    momentsCache.inflight = null
    throw err
  })
  momentsCache.inflight = p
  return p
}

export function peekMomentsFeedShortsCache(): { data: LyricMomentRow[]; loadedAt: number } | null {
  if (!momentsFeedShortsCache.data) return null
  return { data: momentsFeedShortsCache.data, loadedAt: momentsFeedShortsCache.loadedAt }
}

/** Capped lyric_lines load for feed Shorts (does not replace full moments cache). */
export function warmLyricMomentsForFeedShorts(opts?: { force?: boolean }): Promise<LyricMomentRow[]> {
  const force = opts?.force === true
  const fresh =
    momentsFeedShortsCache.data &&
    momentsAtomsCache.data &&
    Date.now() - momentsFeedShortsCache.loadedAt <= PRIMARY_TAB_STALE_MS
  if (!force && fresh && momentsFeedShortsCache.data) {
    return Promise.resolve(momentsFeedShortsCache.data)
  }
  if (momentsFeedShortsCache.inflight) return momentsFeedShortsCache.inflight

  const p = fetchEligibleLyricMomentsForCatalog({ onlyShorts: true })
    .then((rows) => {
      momentsFeedShortsCache.data = rows
      momentsFeedShortsCache.loadedAt = Date.now()
      momentsFeedShortsCache.inflight = null
      return rows
    })
    .catch((err) => {
      momentsFeedShortsCache.inflight = null
      throw err
    })
  momentsFeedShortsCache.inflight = p
  return p
}

/** Clear Discover home + Shorts caches after a song goes live (next open refetches). */
export function invalidatePrimaryTabDiscoveryCaches(): void {
  songsDiscoverCache.data = null
  songsDiscoverCache.loadedAt = 0
  songsDiscoverCache.inflight = null
  songsDiscoverCache.cursorCreatedAt = null
  songsDiscoverCache.cursorId = null
  songsDiscoverCache.hasMore = true

  momentsDiscoverCache.data = null
  momentsDiscoverCache.loadedAt = 0
  momentsDiscoverCache.inflight = null
  momentsDiscoverCache.cursorCreatedAt = null
  momentsDiscoverCache.cursorId = null
  momentsDiscoverCache.hasMore = true

  momentsFeedShortsCache.data = null
  momentsFeedShortsCache.loadedAt = 0
  momentsFeedShortsCache.inflight = null

  momentsCache.data = null
  momentsCache.loadedAt = 0
  momentsCache.inflight = null

  momentsAtomsCache.data = null
  momentsAtomsCache.loadedAt = 0
  momentsAtomsCache.inflight = null
}

/** Map tab path → warm fetches (no Realtime, no pane mount). */
export function warmPrimaryTab(href: string): void {
  if (href === '/feed') {
    void warmFeedPosts()
    return
  }
  if (href === '/discover') {
    void warmSongsDiscoverHome()
    void warmLyricMomentsDiscoverHome()
    void warmFeedPostsPrefetch()
    return
  }
  if (href.startsWith('/discover')) {
    void warmFeedPostsPrefetch()
    return
  }
  if (href === '/you') {
    void warmFeedPostsPrefetch()
    return
  }
  const profileMatch = href.match(/^\/profile\/([^/?#]+)$/)
  if (profileMatch) {
    void warmProfile(decodeURIComponent(profileMatch[1]))
    void warmFeedPostsPrefetch()
  }
  // Notifications list is owned by NotificationsProvider (auth-gated); no public warm.
}
