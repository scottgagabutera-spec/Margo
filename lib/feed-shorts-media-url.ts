import {
  isSupabaseStorageMediaUrl,
  resolveCatalogPlaybackMediaUrl,
  type CatalogPlaybackResolveContext,
} from '@/lib/r2/resolve-catalog-playback-url'

export type FeedShortsMediaContext = CatalogPlaybackResolveContext & {
  artistName: string
}

/** Resolve catalog audio for feed Shorts; never return a Supabase Storage URL. */
export function resolveFeedShortsPlaybackUrl(
  raw: string | null | undefined,
  ctx: FeedShortsMediaContext,
): string | null {
  if (!raw?.trim()) return null
  if (isSupabaseStorageMediaUrl(raw.trim())) {
    const rewritten = resolveCatalogPlaybackMediaUrl(raw, ctx)
    if (!rewritten || isSupabaseStorageMediaUrl(rewritten)) return null
    return rewritten
  }
  const resolved = resolveCatalogPlaybackMediaUrl(raw, ctx) ?? raw.trim()
  if (isSupabaseStorageMediaUrl(resolved)) return null
  return resolved
}

export function isBlockedFeedShortsMediaUrl(url: string | null | undefined): boolean {
  if (!url?.trim()) return true
  return isSupabaseStorageMediaUrl(url.trim())
}