import type { ArtistRow } from '@/lib/discover-view-more-logic'
import type { DiscoverArtistsSort } from '@/lib/discovery/list-discover-artists'

type ArtistsCatalogCache = {
  artists: ArtistRow[]
  songCountByProfileId: Map<string, number>
  sort?: DiscoverArtistsSort
  loadedAt: number
}

let cache: ArtistsCatalogCache | null = null

export function peekArtistsCatalogCache(): ArtistsCatalogCache | null {
  return cache
}

export function writeArtistsCatalogCache(
  next: Omit<ArtistsCatalogCache, 'loadedAt'> & { sort?: DiscoverArtistsSort },
) {
  cache = { ...next, loadedAt: Date.now() }
}

export function clearArtistsCatalogCache() {
  cache = null
}
