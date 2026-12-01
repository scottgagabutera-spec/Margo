/**
 * Copy profile avatar_url / cover_url still on Supabase Storage → R2 (users/{profileId}/avatar|cover).
 * Does NOT delete Supabase objects. Writes a reversible mapping JSON on --apply.
 *
 * Env (.env.local):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SERVICE_KEY)
 *   For --apply: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME
 *   Optional: NEXT_PUBLIC_MARGO_MEDIA_PUBLIC_HOST (default audio.trymargo.com)
 *
 * Usage:
 *   node scripts/migrate-profile-media-supabase-to-r2.mjs --dry-run
 *   node scripts/migrate-profile-media-supabase-to-r2.mjs --apply --batch=5 --backup=./profile-media-migrate.json
 *   node scripts/migrate-profile-media-supabase-to-r2.mjs --rollback=./profile-media-migrate.json
 */
import dotenv from 'dotenv'
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

dotenv.config({ path: '.env.local', quiet: true })

const DEFAULT_PUBLIC_HOST = 'audio.trymargo.com'
const BATCH_DEFAULT = 5
const MAX_BYTES = 5 * 1024 * 1024

function parseArgs() {
  const argv = process.argv.slice(2)
  const rollbackPath =
    argv.find((a) => a.startsWith('--rollback='))?.split('=', 2)[1] ??
    (argv.includes('--rollback') ? argv[argv.indexOf('--rollback') + 1] : null)
  return {
    dryRun: argv.includes('--dry-run') || (!argv.includes('--apply') && !rollbackPath),
    apply: argv.includes('--apply'),
    rollback: rollbackPath,
    backup:
      argv.find((a) => a.startsWith('--backup='))?.split('=', 2)[1] ??
      '.migrate-profile-media-to-r2.backup.json',
    batch: (() => {
      const x = argv.find((a) => a.startsWith('--batch='))?.split('=', 2)[1]
      return x ? Math.max(1, parseInt(x, 10) || BATCH_DEFAULT) : BATCH_DEFAULT
    })(),
    limit: (() => {
      const x = argv.find((a) => a.startsWith('--limit='))?.split('=', 2)[1]
      return x ? Math.max(1, parseInt(x, 10) || 0) : null
    })(),
  }
}

function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim()
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required')
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

function publicHost() {
  return (
    process.env.NEXT_PUBLIC_MARGO_MEDIA_PUBLIC_HOST?.trim() ||
    process.env.MARGO_MEDIA_PUBLIC_HOST?.trim() ||
    DEFAULT_PUBLIC_HOST
  )
}

function r2ObjectKey(profileId, kind) {
  return `users/${profileId}/${kind}`
}

function publicUrlForKey(key) {
  return `https://${publicHost().replace(/^\/+|\/+$/g, '')}/${key.replace(/^\/+/, '')}`
}

function isSupabaseStorageUrl(url) {
  if (!url?.trim()) return false
  try {
    const u = new URL(url.trim().split('?')[0])
    return u.hostname.includes('supabase.co') && u.pathname.includes('/storage/v1/object/')
  } catch {
    return false
  }
}

function contentTypeFromUrl(url) {
  const path = url.split('?')[0].toLowerCase()
  if (path.endsWith('.png')) return 'image/png'
  if (path.endsWith('.webp')) return 'image/webp'
  return 'image/jpeg'
}

function getS3() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || process.env.CLOUDFLARE_ACCOUNT_ID?.trim()
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID?.trim()
  const secretAccessKey =
    process.env.R2_SECRET_ACCESS_KEY?.trim() || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY?.trim()
  const bucket = process.env.R2_BUCKET_NAME?.trim() || process.env.CLOUDFLARE_R2_BUCKET_NAME?.trim() || ''
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error('R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME required for --apply')
  }
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  })
  return { client, bucket }
}

async function fetchBytes(url) {
  const res = await fetch(url, { redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > MAX_BYTES) throw new Error(`File too large (${buf.length} bytes)`)
  return { buf, contentType: res.headers.get('content-type') || contentTypeFromUrl(url) }
}

async function headPublicSize(url) {
  const res = await fetch(url, { method: 'HEAD', redirect: 'follow' })
  if (!res.ok) return null
  const len = res.headers.get('content-length')
  return len ? Number(len) : null
}

async function verifyR2Public(key, expectedBytes) {
  const url = publicUrlForKey(key)
  const res = await fetch(url, { method: 'HEAD', redirect: 'follow' })
  if (!res.ok) throw new Error(`Public HEAD failed ${res.status} for ${url}`)
  const len = Number(res.headers.get('content-length') || 0)
  if (len !== expectedBytes) throw new Error(`Public size ${len} !== ${expectedBytes} for ${key}`)
  return url
}

async function listWorkItems(admin) {
  const { data, error } = await admin
    .from('profiles')
    .select('id, username, avatar_url, cover_url')
    .or(
      'avatar_url.ilike.%supabase.co%/storage/v1/object%,cover_url.ilike.%supabase.co%/storage/v1/object%',
    )
  if (error) throw new Error(error.message)
  const items = []
  for (const row of data || []) {
    for (const kind of ['avatar', 'cover']) {
      const col = kind === 'avatar' ? 'avatar_url' : 'cover_url'
      const url = row[col]
      if (!isSupabaseStorageUrl(url)) continue
      items.push({ profileId: row.id, username: row.username, kind, column: col, previousUrl: url })
    }
  }
  return items
}

async function dryRun(items) {
  let totalBytes = 0
  console.log(`profiles_with_supabase_media_fields: ${items.length}`)
  for (const item of items) {
    const size = (await headPublicSize(item.previousUrl)) ?? (await fetchBytes(item.previousUrl)).buf.length
    totalBytes += size
    const key = r2ObjectKey(item.profileId, item.kind)
    console.log(
      JSON.stringify({
        profileId: item.profileId,
        username: item.username,
        kind: item.kind,
        bytes: size,
        r2Key: key,
        wouldBecome: publicUrlForKey(key),
      }),
    )
  }
  console.log(`total_bytes: ${totalBytes}`)
}

async function applyBatch(admin, s3, bucket, items, records, args) {
  let failed = 0
  for (let i = 0; i < items.length; i += args.batch) {
    const slice = items.slice(i, i + args.batch)
    for (const item of slice) {
      const key = r2ObjectKey(item.profileId, item.kind)
      try {
        const { buf, contentType } = await fetchBytes(item.previousUrl)
        await s3.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: buf,
            ContentType: contentType,
            ContentLength: buf.length,
            CacheControl: 'public, max-age=31536000, immutable',
          }),
        )
        const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
        const r2Len = Number(head.ContentLength || 0)
        if (r2Len !== buf.length) throw new Error(`R2 head size mismatch ${r2Len} vs ${buf.length}`)

        const publicUrl = await verifyR2Public(key, buf.length)
        const newUrl = `${publicUrl}?t=${Date.now()}`

        const { error: upErr } = await admin
          .from('profiles')
          .update({ [item.column]: newUrl })
          .eq('id', item.profileId)
        if (upErr) throw new Error(upErr.message)

        const record = {
          profileId: item.profileId,
          username: item.username,
          kind: item.kind,
          column: item.column,
          previousUrl: item.previousUrl,
          newUrl,
          r2Key: key,
          bytes: buf.length,
          at: new Date().toISOString(),
        }
        records.push(record)
        appendFileSync(args.backup, `${JSON.stringify(record)}\n`)
        console.log('OK', item.username || item.profileId, item.kind, buf.length)
      } catch (e) {
        failed += 1
        const msg = e instanceof Error ? e.message : String(e)
        console.error('FAIL', item.profileId, item.kind, msg)
        if (failed > 3) {
          throw new Error(`Stopping after ${failed} failures (gate)`)
        }
      }
    }
  }
  return failed
}

async function rollback(admin, path) {
  const lines = readFileSync(path, 'utf8').trim().split('\n').filter(Boolean)
  for (const line of lines) {
    const rec = JSON.parse(line)
    const { error } = await admin
      .from('profiles')
      .update({ [rec.column]: rec.previousUrl })
      .eq('id', rec.profileId)
    if (error) throw new Error(error.message)
    console.log('rollback', rec.profileId, rec.kind)
  }
}

async function main() {
  const args = parseArgs()
  const admin = supabaseAdmin()

  if (args.rollback) {
    await rollback(admin, args.rollback)
    return
  }

  let items = await listWorkItems(admin)
  if (args.limit) items = items.slice(0, args.limit)

  if (args.dryRun) {
    await dryRun(items)
    return
  }

  if (!args.apply) {
    console.error('Pass --dry-run or --apply')
    process.exit(1)
  }

  const { client: s3, bucket } = getS3()
  writeFileSync(args.backup, '')
  const records = []
  const failed = await applyBatch(admin, s3, bucket, items, records, args)
  writeFileSync(args.backup.replace(/\.json$/, '.summary.json'), JSON.stringify({ records, failed }, null, 2))
  console.log(`done: ok=${records.length} failed=${failed}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})