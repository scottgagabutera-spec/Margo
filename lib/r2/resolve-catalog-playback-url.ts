import { catalogMediaPublicHost, publicCatalogMediaUrl } from '@/lib/r2/catalog-media-url'
import { catalogAudioObjectKey } from '@/lib/r2/r2-object-naming'

const PUBLIC_HOST = catalogMediaPublicHost().toLowerCase()

export function isSupabaseStorageMediaUrl(url: string): boolean {
  if (!url?.trim()) return false
  try {
    const u = new URL(url.trim())
    return u.hostname.includes('supabase.co') && u.pathname.includes('/storage/v1/object/')
  } catch {
    return false
  }
}

export function isDirectR2ApiHost(url: string): boolean {
  if (!url?.trim()) return false
  try {
    return new URL(url.trim()).hostname.toLowerCase().includes('r2.cloudflarestorage.com')
  } catch {
    return false
  }
}

function extFromUrl(url: string): string {
  try {
    const base = new URL(url.trim()).pathname.split('/').pop() || ''
    const i = base.lastIndexOf('.')
    return i > 0 ? base.slice(i + 1).toLowerCase() : 'mp3'
  } catch {
    return 'mp3'
  }
}

function isCanonicalCatalogHost(host: string): boolean {
  const h = host.toLowerCase()
  return h === PUBLIC_HOST || h === 'audio.trymargo.com' || h.endsWith('.trymargo.com')
}

export type CatalogPlaybackResolveContext = {
  profileId: string
  songId: string
  songTitle: string
  artistName?: string | null
}

/**
 * Promote / export / playback must use public catalog host URLs — never Supabase Storage
 * or presigned *.r2.cloudflarestorage.com endpoints in the browser.
 */
export function resolveCatalogPlaybackMediaUrl(
  raw: string | null | undefined,
  ctx?: CatalogPlaybackResolveContext,
): string | null {
  if (!raw?.trim()) return null
  const url = raw.trim()
  if (isDirectR2ApiHost(url)) return null
  try {
    const parsed = new URL(url)
    if (isCanonicalCatalogHost(parsed.hostname)) {
      return url
    }
    if (isSupabaseStorageMediaUrl(url)) {
      if (!ctx?.profileId || !ctx.songId || !ctx.songTitle?.trim()) return null
      const ext = extFromUrl(url)
      const artistSlug = ctx.artistName?.trim() || 'unknown'
      const key = catalogAudioObjectKey(
        artistSlug,
        ctx.profileId,
        ctx.songTitle,
        ctx.songId,
        ext,
      )
      return publicCatalogMediaUrl(key)
    }
    return null
  } catch {
    return null
  }
}