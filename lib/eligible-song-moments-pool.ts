/**
 * Song-level eligible moment pool — candidates per song, first buildable moment wins.
 */
import { createClient } from '@/lib/supabase/client'
import type { CatalogLyricAtom } from '@/lib/catalog-lyric-unit'
import type { LyricMomentRow } from '@/lib/lyric-moment-row'
import { CATALOG_UNIT_DEFAULT_RADIUS } from '@/lib/catalog-lyric-unit'
import { utcDayKey } from '@/lib/shorts-shelf-rotation'
import { parseAtmosphere } from '@/lib/atmosphere'
import { buildLyricMomentsFromRows } from '@/lib/lyric-moments-board'
import {
  assertEligibleSongCursorPair,
  DISCOVER_HOME_CANDIDATE_SONGS,
  orderedCandidateLineIndices,
  POOL_MAX_SONGS,
  POOL_PAGE_SIZE,
  rpcFunctionMissing,
} from '@/lib/eligible-song-moment-candidates'

export {
  DISCOVER_HOME_CANDIDATE_SONGS,
  POOL_MAX_SONGS,
  POOL_PAGE_SIZE,
} from '@/lib/eligible-song-moment-candidates'

/** @deprecated use POOL_PAGE_SIZE */
export const ELIGIBLE_SONG_MOMENTS_PAGE_SIZE = POOL_PAGE_SIZE
/** @deprecated use POOL_MAX_SONGS */
export const ELIGIBLE_SONG_MOMENTS_MAX_SONGS = POOL_MAX_SONGS

export const ELIGIBLE_SONG_FALLBACK_SONG_BATCH = 25

const supabase = createClient()

export type EligibleSongMomentPick = {
  songId: string
  ownerProfileId: string
  createdAt: string
  candidateLineIndices: number[]
}

export type EligiblePoolFetchResult = {
  rows: LyricMomentRow[]
  fetchPath: 'rpc' | 'fallback'
  rpcPageCount: number
  lineQueryCount: number
  atomsBySong: Record<string, CatalogLyricAtom[]>
}

let lastEligiblePoolFetchPath: 'rpc' | 'fallback' | 'none' = 'none'

const poolBuildInflight = new Map<string, Promise<EligiblePoolFetchResult>>()

export function peekLastEligiblePoolFetchPath(): 'rpc' | 'fallback' | 'none' {
  return lastEligiblePoolFetchPath
}

function resolveFirstBuildableMomentRow(
  meta: SongMeta,
  candidateLineIndices: number[],
  atomsBySong: CatalogLyricAtom[],
): LyricMomentRow | null {
  for (const lineIndex of candidateLineIndices) {
    const atom = atomsBySong.find((a) => a.lineIndex === lineIndex)
    const vibes = atom?.vibes?.filter(Boolean) ?? []
    if (vibes.length === 0) continue
    const row: LyricMomentRow = {
      lineIndex,
      text: atom?.text ?? '',
      startSec: atom?.startSec ?? 0,
      endSec: atom?.endSec ?? 0,
      songId: meta.songId,
      songTitle: meta.songTitle,
      artist: meta.artist,
      ownerProfileId: meta.ownerProfileId,
      artwork: meta.artwork,
      audioUrl: meta.audioUrl,
      vibes,
      atmosphere: meta.atmosphere,
    }
    const built = buildLyricMomentsFromRows([row], { [meta.songId]: atomsBySong }, {
      shuffle: false,
    })
    if (built.length > 0) return row
  }
  return null
}

const LINE_SELECT_MINIMAL = `
  line_index,
  text,
  start_sec,
  end_sec,
  song_id,
  lyric_line_vibes ( vibe ),
  songs!inner (
    title,
    artist_display_name,
    owner_profile_id,
    artwork_url,
    audio_url,
    status,
    atmosphere
  )
`

function neededLineIndexes(candidates: number[]): number[] {
  const out = new Set<number>()
  for (const picked of candidates) {
    for (let d = -CATALOG_UNIT_DEFAULT_RADIUS; d <= CATALOG_UNIT_DEFAULT_RADIUS; d += 1) {
      const i = picked + d
      if (i >= 0) out.add(i)
    }
  }
  return [...out]
}

type SongMeta = {
  songId: string
  songTitle: string
  artist: string
  ownerProfileId: string
  artwork?: string | null
  audioUrl?: string | null
  atmosphere?: ReturnType<typeof parseAtmosphere>
}

function parseSongMeta(row: Record<string, unknown>): SongMeta | null {
  const song = Array.isArray(row.songs) ? row.songs[0] : row.songs
  if (!song || (song as { status?: string }).status === 'hidden') return null
  const songRec = song as {
    title: string
    artist_display_name: string
    owner_profile_id: string
    artwork_url: string | null
    audio_url: string | null
    atmosphere: string | null
  }
  return {
    songId: row.song_id as string,
    songTitle: songRec.title,
    artist: songRec.artist_display_name,
    ownerProfileId: songRec.owner_profile_id,
    artwork: songRec.artwork_url,
    audioUrl: songRec.audio_url,
    atmosphere: parseAtmosphere(songRec.atmosphere),
  }
}

async function hydrateCandidateLines(picks: EligibleSongMomentPick[]): Promise<{
  rows: LyricMomentRow[]
  atomsBySong: Record<string, CatalogLyricAtom[]>
}> {
  if (picks.length === 0) return { rows: [], atomsBySong: {} }
  const songIds = picks.map((p) => p.songId)
  const allowed = new Map<string, Set<number>>()
  for (const p of picks) {
    allowed.set(p.songId, new Set(neededLineIndexes(p.candidateLineIndices)))
  }

  const { data, error } = await supabase
    .from('lyric_lines')
    .select(LINE_SELECT_MINIMAL)
    .in('song_id', songIds)

  if (error) {
    throw new Error(`hydrateCandidateLines failed: ${error.message}`)
  }

  const filtered = (data as Record<string, unknown>[] || []).filter((row) => {
    const sid = row.song_id as string
    const li = row.line_index as number
    return allowed.get(sid)?.has(li) === true
  })

  const atomsBySong: Record<string, CatalogLyricAtom[]> = {}
  const metaBySong = new Map<string, SongMeta>()

  for (const row of filtered) {
    const meta = parseSongMeta(row)
    if (!meta) continue
    metaBySong.set(meta.songId, meta)
    const lineIndex = row.line_index as number
    const vibes = ((row.lyric_line_vibes as { vibe: string }[]) || [])
      .map((v) => v.vibe)
      .filter(Boolean)
    const atom: CatalogLyricAtom = {
      lineIndex,
      text: row.text as string,
      startSec: Number(row.start_sec),
      endSec: Number(row.end_sec),
      vibes,
    }
    if (!atomsBySong[meta.songId]) atomsBySong[meta.songId] = []
    atomsBySong[meta.songId].push(atom)
  }

  for (const id of Object.keys(atomsBySong)) {
    atomsBySong[id].sort((a, b) => a.lineIndex - b.lineIndex)
  }

  const rows: LyricMomentRow[] = []
  for (const pick of picks) {
    const meta = metaBySong.get(pick.songId)
    const atoms = atomsBySong[pick.songId]
    if (!meta || !atoms?.length) continue
    const resolved = resolveFirstBuildableMomentRow(meta, pick.candidateLineIndices, atoms)
    if (resolved) rows.push(resolved)
  }

  return { rows, atomsBySong }
}

async function fetchEligiblePicksRpcPage(
  afterCreatedAt: string | null,
  afterId: string | null,
  onlyShorts: boolean,
  utcDay: string,
): Promise<{ picks: EligibleSongMomentPick[] }> {
  assertEligibleSongCursorPair(afterCreatedAt, afterId)

  const { data, error } = await supabase.rpc('list_eligible_song_moments', {
    after_created_at: afterCreatedAt,
    after_id: afterId,
    page_size: POOL_PAGE_SIZE,
    only_shorts: onlyShorts,
    utc_day: utcDay,
  })

  if (error) {
    if (rpcFunctionMissing({ code: error.code, message: error.message })) {
      throw Object.assign(new Error(error.message), { code: error.code, rpcMissing: true })
    }
    throw new Error(`list_eligible_song_moments: ${error.message}`)
  }

  const picks: EligibleSongMomentPick[] = (data || []).map((row: Record<string, unknown>) => ({
    songId: row.song_id as string,
    ownerProfileId: row.owner_profile_id as string,
    createdAt: row.created_at as string,
    candidateLineIndices: (row.candidate_line_indices as number[]) || [],
  }))
  return { picks }
}

async function fetchEligiblePicksRpc(
  onlyShorts: boolean,
  utcDay: string,
  maxSongs: number,
): Promise<{ picks: EligibleSongMomentPick[]; pageCount: number }> {
  const all: EligibleSongMomentPick[] = []
  let afterCreatedAt: string | null = null
  let afterId: string | null = null
  let pageCount = 0

  while (all.length < maxSongs) {
    let page: EligibleSongMomentPick[]
    try {
      const res = await fetchEligiblePicksRpcPage(afterCreatedAt, afterId, onlyShorts, utcDay)
      page = res.picks
    } catch (e: unknown) {
      if (e && typeof e === 'object' && 'rpcMissing' in e && (e as { rpcMissing: boolean }).rpcMissing) {
        throw e
      }
      throw e
    }
    pageCount += 1
    if (page.length === 0) break
    all.push(...page)
    if (page.length < POOL_PAGE_SIZE) break
    const last = page[page.length - 1]
    afterCreatedAt = last.createdAt
    afterId = last.songId
    if (all.length >= maxSongs) break
  }

  return { picks: all.slice(0, maxSongs), pageCount }
}

type RawSongRow = {
  id: string
  owner_profile_id: string
  created_at: string
  shorts_enabled: boolean | null
}

async function fetchEligiblePicksFallbackPage(
  afterCreatedAt: string | null,
  afterId: string | null,
  onlyShorts: boolean,
  utcDay: string,
): Promise<EligibleSongMomentPick[]> {
  assertEligibleSongCursorPair(afterCreatedAt, afterId)

  let query = supabase
    .from('songs')
    .select('id, owner_profile_id, created_at, shorts_enabled, profiles!inner(artist_status)')
    .eq('status', 'live')
    .is('deleted_at', null)
    .not('audio_url', 'is', null)
    .eq('profiles.artist_status', 'active')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(ELIGIBLE_SONG_FALLBACK_SONG_BATCH)

  if (afterCreatedAt != null && afterId != null) {
    query = query.or(
      `and(created_at.lt.${afterCreatedAt}),and(created_at.eq.${afterCreatedAt},id.lt.${afterId})`,
    )
  }

  const { data, error } = await query
  if (error) {
    throw new Error(`fallback songs page failed: ${error.message}`)
  }

  const songs = ((data as RawSongRow[]) || []).filter((s) => !onlyShorts || s.shorts_enabled !== false)
  if (songs.length === 0) return []

  const ids = songs.map((s) => s.id)
  const { data: vibeRows, error: vibeErr } = await supabase
    .from('lyric_lines')
    .select('song_id, line_index, lyric_line_vibes!inner(vibe)')
    .in('song_id', ids)

  if (vibeErr) {
    throw new Error(`fallback vibed lines failed: ${vibeErr.message}`)
  }

  const bySong = new Map<string, number[]>()
  for (const row of vibeRows || []) {
    const sid = row.song_id as string
    const li = row.line_index as number
    const list = bySong.get(sid) ?? []
    list.push(li)
    bySong.set(sid, list)
  }

  const picks: EligibleSongMomentPick[] = []
  for (const s of songs) {
    const indices = bySong.get(s.id)
    if (!indices?.length) continue
    picks.push({
      songId: s.id,
      ownerProfileId: s.owner_profile_id,
      createdAt: s.created_at,
      candidateLineIndices: orderedCandidateLineIndices(s.id, indices, utcDay),
    })
  }
  return picks
}

async function fetchEligiblePicksFallback(
  onlyShorts: boolean,
  utcDay: string,
  maxSongs: number,
): Promise<{ picks: EligibleSongMomentPick[]; pageCount: number }> {
  console.warn(
    '[Margo] list_eligible_song_moments RPC not available — using bounded keyset fallback for eligible moment pool',
  )
  const all: EligibleSongMomentPick[] = []
  let afterCreatedAt: string | null = null
  let afterId: string | null = null
  let pageCount = 0

  while (all.length < maxSongs) {
    pageCount += 1
    const page = await fetchEligiblePicksFallbackPage(afterCreatedAt, afterId, onlyShorts, utcDay)
    if (page.length === 0) break
    all.push(...page)
    const last = page[page.length - 1]
    afterCreatedAt = last.createdAt
    afterId = last.songId
    if (page.length < ELIGIBLE_SONG_FALLBACK_SONG_BATCH) break
  }

  return { picks: all.slice(0, maxSongs), pageCount }
}

function isRpcMissingError(e: unknown): boolean {
  return !!(e && typeof e === 'object' && 'rpcMissing' in e && (e as { rpcMissing: boolean }).rpcMissing)
}

async function buildEligiblePoolInner(options: {
  onlyShorts: boolean
  utcDay: string
  maxSongs: number
}): Promise<EligiblePoolFetchResult> {
  let picks: EligibleSongMomentPick[]
  let fetchPath: 'rpc' | 'fallback'
  let rpcPageCount: number

  try {
    const rpcResult = await fetchEligiblePicksRpc(options.onlyShorts, options.utcDay, options.maxSongs)
    picks = rpcResult.picks
    fetchPath = 'rpc'
    rpcPageCount = rpcResult.pageCount
  } catch (e: unknown) {
    if (!isRpcMissingError(e)) throw e
    const fb = await fetchEligiblePicksFallback(options.onlyShorts, options.utcDay, options.maxSongs)
    picks = fb.picks
    fetchPath = 'fallback'
    rpcPageCount = fb.pageCount
  }

  lastEligiblePoolFetchPath = fetchPath

  const momentRows: LyricMomentRow[] = []
  const atomsBySong: Record<string, CatalogLyricAtom[]> = {}
  let lineQueryCount = 0
  for (let i = 0; i < picks.length; i += POOL_PAGE_SIZE) {
    const chunk = picks.slice(i, i + POOL_PAGE_SIZE)
    const hydrated = await hydrateCandidateLines(chunk)
    lineQueryCount += 1
    momentRows.push(...hydrated.rows)
    for (const [songId, atoms] of Object.entries(hydrated.atomsBySong)) {
      atomsBySong[songId] = atoms
    }
  }

  return {
    rows: momentRows,
    fetchPath,
    rpcPageCount,
    lineQueryCount,
    atomsBySong,
  }
}

export async function fetchEligibleSongMomentsPool(options: {
  onlyShorts: boolean
  utcDay?: string
  maxSongs?: number
}): Promise<EligiblePoolFetchResult> {
  const utcDay = options.utcDay ?? utcDayKey(new Date())
  const maxSongs = options.maxSongs ?? POOL_MAX_SONGS
  const inflightKey = `${options.onlyShorts}:${utcDay}:${maxSongs}`
  const existing = poolBuildInflight.get(inflightKey)
  if (existing) return existing

  const p = buildEligiblePoolInner({
    onlyShorts: options.onlyShorts,
    utcDay,
    maxSongs,
  }).finally(() => {
    poolBuildInflight.delete(inflightKey)
  })
  poolBuildInflight.set(inflightKey, p)
  return p
}

export async function fetchEligibleSongMomentsKeysetPage(options: {
  onlyShorts: boolean
  afterCreatedAt: string | null
  afterId: string | null
  utcDay?: string
}): Promise<{
  rows: LyricMomentRow[]
  picks: EligibleSongMomentPick[]
  fetchPath: 'rpc' | 'fallback'
  atomsBySong: Record<string, CatalogLyricAtom[]>
}> {
  const utcDay = options.utcDay ?? utcDayKey(new Date())
  try {
    const { picks } = await fetchEligiblePicksRpcPage(
      options.afterCreatedAt,
      options.afterId,
      options.onlyShorts,
      utcDay,
    )
    lastEligiblePoolFetchPath = 'rpc'
    const hydrated = await hydrateCandidateLines(picks)
    return {
      rows: hydrated.rows,
      picks,
      fetchPath: 'rpc',
      atomsBySong: hydrated.atomsBySong,
    }
  } catch (e: unknown) {
    if (!isRpcMissingError(e)) throw e
    lastEligiblePoolFetchPath = 'fallback'
    const picks = await fetchEligiblePicksFallbackPage(
      options.afterCreatedAt,
      options.afterId,
      options.onlyShorts,
      utcDay,
    )
    const hydrated = await hydrateCandidateLines(picks)
    return {
      rows: hydrated.rows,
      picks,
      fetchPath: 'fallback',
      atomsBySong: hydrated.atomsBySong,
    }
  }
}