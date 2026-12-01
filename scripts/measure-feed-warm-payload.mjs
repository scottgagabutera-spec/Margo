/**
 * Compare JSON response size: FEED_PAGE_SIZE (200) vs FEED_WARM_PREFETCH_SIZE (40).
 * Uses the same POST_SELECT shape as lib/primary-tab-prefetch.ts (read-only).
 *
 * Env: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (or SUPABASE_SERVICE_ROLE_KEY)
 *
 * Usage: node scripts/measure-feed-warm-payload.mjs
 */
import dotenv from 'dotenv'
import { createClient } from '@supabase/supabase-js'

dotenv.config({ path: '.env.local', quiet: true })

const FEED_PAGE_SIZE = 200
const FEED_WARM_PREFETCH_SIZE = 40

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
  songs:song_id ( audio_url, artwork_url, is_ai_generated, atmosphere, artist_display_name, title ),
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
    songs:song_id ( audio_url, artwork_url, is_ai_generated, atmosphere, artist_display_name, title )
  )
`

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and a Supabase key required')
  return createClient(url, key)
}

async function fetchBytes(supabase, limit) {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .is('parent_post_id', null)
    .is('content_removed_at', null)
    .not('status', 'in', '("hidden","private","sent")')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(error.message)
  const json = JSON.stringify(data ?? [])
  return { rows: (data ?? []).length, bytes: Buffer.byteLength(json, 'utf8') }
}

async function main() {
  const supabase = client()
  const full = await fetchBytes(supabase, FEED_PAGE_SIZE)
  const warm = await fetchBytes(supabase, FEED_WARM_PREFETCH_SIZE)
  console.log(JSON.stringify({ feed_mount: full, cross_tab_warm: warm }, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})