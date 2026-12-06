/** Pure guards for Hub “new artist” merge (catch-up + realtime). */

export type HubProfileArtistRow = {
  id?: string
  username?: string
  display_name?: string | null
  is_artist?: boolean
  is_private?: boolean
}

export function isPublicNewArtistProfileRow(
  row: HubProfileArtistRow | null | undefined,
): row is HubProfileArtistRow & { id: string; username: string } {
  if (!row?.id || !row.is_artist || !row.username) return false
  if (row.is_private) return false
  return true
}

export function shouldAnnounceHubNewArtistFromRealtime(
  next: HubProfileArtistRow | null | undefined,
  prev: { is_artist?: boolean } | null | undefined,
): next is HubProfileArtistRow & { id: string; username: string } {
  if (!isPublicNewArtistProfileRow(next)) return false
  if (prev?.is_artist === true) return false
  return true
}