/**
 * Song-level eligible moment pool — one vibed line per song (UTC-day pick).
 * Uses list_eligible_song_moments RPC when applied; bounded keyset fallback otherwise.
 */
import { createClient } from '@/lib/supabase/client'
import type { CatalogLyricAtom } from '@/lib/catalog-lyric-unit'
import type { LyricMomentRow } from '@/lib/lyric-moment-row'
import { CATALOG_UNIT_DEFAULT_RADIUS } from '@/lib/catalog-lyric-unit'
import { stableHash32, utcDayKey } from '@/lib/shorts-shelf-rotation'
import { parseAtmosphere } from '@/lib/atmosphere'

const supabase = createClient()

export const ELIGIBLE_SONG_MOMENTS_PAGE_SIZE = 50
export const ELIGIBLE_SONG_MOMENTS_MAX_SONGS = 1_000
export const ELIGIBLE_SONG_FALLBACK_SONG_BATCH = 25

export type EligibleSongMomentPick = {
  songId: string
  ownerProfileId: string
  createdAt: string
  lineIndex: number
}

export type EligiblePoolFetchResult = {
  rows: LyricMomentRow[]
  fetchPath: 'rpc' | 'fallback'
  rpcPageCount: number
  lineQueryCount: number
  atomsBySong: Record<string, CatalogLyricAtom[]>
}

let lastEligiblePoolFetchPath: 'rpc' | 'fallback' | 'none' = 'none'

export function peekLastEligiblePoolFetchPath(): 'rpc' | 'fallback' | 'none' {
  return lastEligiblePoolFetchPath
}

const LINE_SELECT = `
  line_index,
  text,
  start_sec,
  end_sec,
  song_id,
  lyric_line_vibes ( vibe ),
  songs!inner (
    id,
    title,
    artist_display_name,
    owner_profile_id,
    artwork_url,
    audio_url,
    status,
    atmosphere
  )
`

export function pickLineIndexForSongUtcDay(
  songId: string,
  lineIndices: number[],
  utcDay: string,
): number | null {
  if (lineIndices.length === 0) return null
  const sorted = [...lineIndices].sort((a, b) => a - b)
  const idx = stableHash32(`${songId}:${utcDay}`) % sorted.length
  return sorted[idx] ?? null
}

function neededLineIndexes(picked: number): number[] {
  const out = new Set<number>()
  for (let d = -CATALOG_UNIT_DEFAULT_RADIUS; d <= CATALOG_UNIT_DEFAULT_RADIUS; d += 1) {
    const i = picked + d
    if (i >= 0) out.add(i)
  }
  return [...out]
}

type HydrateResult = {
  momentRows: LyricMomentRow[]
  atomsBySong: Record<string, CatalogLyricAtom[]>
}

function buildAtomsFromFiltered(
  filtered: Record<string, unknown>[],
  vibesBySongLine: Map<string, string[]>,
): Record<string, CatalogLyricAtom[]> {
  const out: Record<string, CatalogLyricAtom[]> = {}
  for (const row of filtered) {
    const songId = row.song_id as string
    const lineIndex = row.line_index as number
    const vibeKey = `${songId}_${lineIndex}`
    const vibes = vibesBySongLine.get(vibeKey)
      || ((row.lyric_line_vibes as { vibe: string }[]) || []).map((v) => v.vibe).filter(Boolean)
    if (vibes.length > 0) vibesBySongLine.set(vibeKey, vibes)
    const atom: CatalogLyricAtom = {
      lineIndex,
      text: row.text as string,
      startSec: Number(row.start_sec),
      endSec: Number(row.end_sec),
      vibes,
    }
    if (!out[songId]) out[songId] = []
    out[songId].push(atom)
  }
  for (const id of Object.keys(out)) {
    out[id].sort((a, b) => a.lineIndex - b.lineIndex)
  }
  return out
}

async function hydratePickedLines(picks: EligibleSongMomentPick[]): Promise<HydrateResult> {
  if (picks.length === 0) return { momentRows: [], atomsBySong: {} }
  const songIds = picks.map((p) => p.songId)
  const allowed = new Map<string, Set<number>>()
  const pickSet = new Set<string>()
  for (const p of picks) {
    allowed.set(p.songId, new Set(neededLineIndexes(p.lineIndex)))
    pickSet.add(`${p.songId}:${p.lineIndex}`)
  }

  const { data, error } = await supabase
    .from('lyric_lines')
    .select(LINE_SELECT)
    .in('song_id', songIds)

  if (error) {
    console.error('hydratePickedLines: failed', error)
    return { momentRows: [], atomsBySong: {} }
  }

  const filtered = (data as Record<string, unknown>[] || []).filter((row) => {
    const sid = row.song_id as string
    const li = row.line_index as number
    return allowed.get(sid)?.has(li) === true
  })

  const vibesBySongLine = new Map<string, string[]>()
  const momentRows: LyricMomentRow[] = []

  for (const row of filtered) {
    const song = Array.isArray(row.songs) ? row.songs[0] : row.songs
    if (!song || (song as { status?: string }).status === 'hidden') continue
    const songRec = song as {
      id: string
      title: string
      artist_display_name: string
      owner_profile_id: string
      artwork_url: string | null
      audio_url: string | null
      atmosphere: string | null
    }
    const lineIndex = row.line_index as number
    const vibes = ((row.lyric_line_vibes as { vibe: string }[]) || [])
      .map((v) => v.vibe)
      .filter(Boolean)
    const vibeKey = `${songRec.id}_${lineIndex}`
    if (vibes.length > 0) vibesBySongLine.set(vibeKey, vibes)
    if (!pickSet.has(`${songRec.id}:${lineIndex}`) || vibes.length === 0) continue
    momentRows.push({
      lineIndex,
      text: row.text as string,
      startSec: Number(row.start_sec),
      endSec: Number(row.end_sec),
      songId: songRec.id,
      songTitle: songRec.title,
      artist: songRec.artist_display_name,
      ownerProfileId: songRec.owner_profile_id,
      artwork: songRec.artwork_url,
      audioUrl: songRec.audio_url,
      vibes,
      atmosphere: parseAtmosphere(songRec.atmosphere),
    })
  }

  const atomsBySong = buildAtomsFromFiltered(filtered, vibesBySongLine)
  return { momentRows, atomsBySong }
}

async function fetchEligiblePicksRpcPage(
  afterCreatedAt: string | null,
  afterId: string | null,
  onlyShorts: boolean,
  utcDay: string,
): Promise<{ picks: EligibleSongMomentPick[]; error: { code?: string; message: string } | null }> {
  const { data, error } = await supabase.rpc('list_eligible_song_moments', {
    after_created_at: afterCreatedAt,
    after_id: afterId,
    page_size: ELIGIBLE_SONG_MOMENTS_PAGE_SIZE,
    only_shorts: onlyShorts,
    utc_day: utcDay,
  })

  if (error) {
    return { picks: [], error: { code: error.code, message: error.message } }
  }

  const picks: EligibleSongMomentPick[] = (data || []).map((row: Record<string, unknown>) => ({
    songId: row.song_id as string,
    ownerProfileId: row.owner_profile_id as string,
    createdAt: row.created_at as string,
    lineIndex: row.line_index as number,
  }))
  return { picks, error: null }
}

function rpcLooksMissing(error: { code?: string; message: string }): boolean {
  return (
    error.code === '42883'
    || error.code === 'PGRST202'
    || /list_eligible_song_moments/i.test(error.message)
    || /could not find the function/i.test(error.message)
  )
}

async function fetchEligiblePicksRpc(
  onlyShorts: boolean,
  utcDay: string,
  maxSongs: number,
): Promise<{ picks: EligibleSongMomentPick[]; pageCount: number } | { missing: true }> {
  const all: EligibleSongMomentPick[] = []
  let afterCreatedAt: string | null = null
  let afterId: string | null = null
  let pageCount = 0

  while (all.length < maxSongs) {
    const { picks, error } = await fetchEligiblePicksRpcPage(
      afterCreatedAt,
      afterId,
      onlyShorts,
      utcDay,
    )
    if (error) {
      if (rpcLooksMissing(error)) return { missing: true }
      console.error('list_eligible_song_moments rpc failed', error.message)
      return { missing: true }
    }
    pageCount += 1
    if (picks.length === 0) break
    all.push(...picks)
    if (picks.length < ELIGIBLE_SONG_MOMENTS_PAGE_SIZE) break
    const last = picks[picks.length - 1]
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
    console.error('fallback songs page failed', error)
    return []
  }

  const songs = ((data as RawSongRow[]) || []).filter((s) => {
    if (onlyShorts && s.shorts_enabled === false) return false
    const urlRow = s as RawSongRow & { audio_url?: string }
    return true
  })

  if (songs.length === 0) return []

  const ids = songs.map((s) => s.id)
  const { data: vibeRows, error: vibeErr } = await supabase
    .from('lyric_lines')
    .select('song_id, line_index, lyric_line_vibes!inner(vibe)')
    .in('song_id', ids)

  if (vibeErr) {
    console.error('fallback vibed lines failed', vibeErr)
    return []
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
    const lineIndex = pickLineIndexForSongUtcDay(s.id, indices, utcDay)
    if (lineIndex == null) continue
    picks.push({
      songId: s.id,
      ownerProfileId: s.owner_profile_id,
      createdAt: s.created_at,
      lineIndex,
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

export async function fetchEligibleSongMomentsPool(options: {
  onlyShorts: boolean
  utcDay?: string
  maxSongs?: number
}): Promise<EligiblePoolFetchResult> {
  const utcDay = options.utcDay ?? utcDayKey(new Date())
  const maxSongs = options.maxSongs ?? ELIGIBLE_SONG_MOMENTS_MAX_SONGS
  const rpcResult = await fetchEligiblePicksRpc(options.onlyShorts, utcDay, maxSongs)

  let picks: EligibleSongMomentPick[]
  let fetchPath: 'rpc' | 'fallback'
  let rpcPageCount: number

  if ('missing' in rpcResult) {
    const fb = await fetchEligiblePicksFallback(options.onlyShorts, utcDay, maxSongs)
    picks = fb.picks
    fetchPath = 'fallback'
    rpcPageCount = fb.pageCount
  } else {
    picks = rpcResult.picks
    fetchPath = 'rpc'
    rpcPageCount = rpcResult.pageCount
  }

  lastEligiblePoolFetchPath = fetchPath

  const momentRows: LyricMomentRow[] = []
  const atomsBySong: Record<string, CatalogLyricAtom[]> = {}
  let lineQueryCount = 0
  for (let i = 0; i < picks.length; i += ELIGIBLE_SONG_MOMENTS_PAGE_SIZE) {
    const chunk = picks.slice(i, i + ELIGIBLE_SONG_MOMENTS_PAGE_SIZE)
    const hydrated = await hydratePickedLines(chunk)
    lineQueryCount += 1
    momentRows.push(...hydrated.momentRows)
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
  const { picks, error } = await fetchEligiblePicksRpcPage(
    options.afterCreatedAt,
    options.afterId,
    options.onlyShorts,
    utcDay,
  )
  if (error) {
    lastEligiblePoolFetchPath = 'fallback'
    const fbPicks = await fetchEligiblePicksFallbackPage(
      options.afterCreatedAt,
      options.afterId,
      options.onlyShorts,
      utcDay,
    )
    const hydrated = await hydratePickedLines(fbPicks)
    return {
      rows: hydrated.momentRows,
      picks: fbPicks,
      fetchPath: 'fallback',
      atomsBySong: hydrated.atomsBySong,
    }
  }
  lastEligiblePoolFetchPath = 'rpc'
  const hydrated = await hydratePickedLines(picks)
  return {
    rows: hydrated.momentRows,
    picks,
    fetchPath: 'rpc',
    atomsBySong: hydrated.atomsBySong,
  }
}