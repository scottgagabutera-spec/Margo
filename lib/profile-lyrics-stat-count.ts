/**
 * Lyrics stat on profile header — visitors must never count private posts.
 */
export function profileLyricsStatCount(opts: {
  isOwnProfile: boolean
  serverPostsCount: number | null
  publicPostsLoaded: number
  ownerTabCount: number
}): number {
  if (opts.isOwnProfile) {
    return opts.serverPostsCount ?? opts.ownerTabCount
  }
  return opts.publicPostsLoaded
}