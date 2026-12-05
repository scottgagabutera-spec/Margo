/**
 * Read-only inventory: rows with *.supabase.co media URLs + Storage bucket list metadata (no downloads).
 * Usage: node scripts/audit-supabase-media-inventory.mjs [--firebase]
 */
import dotenv from 'dotenv'
import { createClient } from '@supabase/supabase-js'

dotenv.config({ path: '.env.local', quiet: true })

function isSupabaseStorageUrl(url) {
  if (!url?.trim()) return false
  try {
    const u = new URL(String(url).trim())
    return u.hostname.includes('supabase.co') && u.pathname.includes('/storage/v1/object/')
  } catch {
    return false
  }
}

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim()
  if (!url || !key) throw new Error('Missing Supabase admin env')
  return createClient(url, key, { auth: { persistSession: false } })
}

async function countIlike(client, table, column, extra = () => ({})) {
  const { count, error } = await client
    .from(table)
    .select('*', { count: 'exact', head: true })
    .ilike(column, '%supabase.co%/storage/v1/object%')
  if (error) return { error: error.message, count: null }
  return { count: count ?? 0 }
}

async function listSample(client, table, columns, limit = 20) {
  const sel = columns.join(', ')
  const { data, error } = await client.from(table).select(sel).limit(500)
  if (error) return { error: error.message, rows: [] }
  const hits = (data || []).filter((row) =>
    columns.some((c) => isSupabaseStorageUrl(row[c])),
  )
  return { sample: hits.slice(0, limit) }
}

async function listBucketMeta(adminClient, bucket) {
  let offset = 0
  const limit = 1000
  let totalObjects = 0
  let totalBytes = 0
  for (;;) {
    const { data, error } = await adminClient.storage.from(bucket).list('', {
      limit,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    })
    if (error) return { error: error.message }
    const items = data || []
    for (const item of items) {
      if (item.id) {
        totalObjects += 1
        totalBytes += Number(item.metadata?.size) || 0
      }
    }
    if (items.length < limit) break
    offset += limit
    if (offset > 50_000) break
  }
  return { totalObjects, totalBytes }
}

async function main() {
  const client = admin()
  const report = { generatedAt: new Date().toISOString(), tables: {}, buckets: {} }

  report.tables.songs_audio = await countIlike(client, 'songs', 'audio_url')
  report.tables.songs_artwork = await countIlike(client, 'songs', 'artwork_url')
  report.tables.promote_rendered = await countIlike(client, 'promote_queue', 'rendered_video_url')
  report.tables.profiles_avatar = await countIlike(client, 'profiles', 'avatar_url')
  report.tables.profiles_cover = await countIlike(client, 'profiles', 'cover_url')

  const memPhotos = await client
    .from('memory_photos')
    .select('id, r2_key', { count: 'exact', head: true })
    .is('r2_key', null)
  report.tables.memory_photos_missing_r2_key = memPhotos.error
    ? { error: memPhotos.error.message }
    : { count: memPhotos.count ?? 0 }

  report.samples = {
    songs: await listSample(client, 'songs', ['id', 'title', 'audio_url', 'artwork_url', 'owner_profile_id']),
    promote_queue: await listSample(client, 'promote_queue', ['id', 'rendered_video_url', 'song_title']),
    profiles: await listSample(client, 'profiles', ['id', 'username', 'avatar_url', 'cover_url']),
  }

  for (const bucket of ['song-audio', 'song-artwork', 'avatars']) {
    report.buckets[bucket] = await listBucketMeta(client, bucket)
  }

  const firebase = process.argv.includes('--firebase')
  if (firebase) {
    report.firebase = { note: 'Run scripts/audit-song-hosts.mjs --firebase for RTDB song URLs' }
  }

  console.log(JSON.stringify(report, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})