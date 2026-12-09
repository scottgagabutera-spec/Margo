/**
 * Lyrics stat on profile header — visitors must never count private posts.
 */
export function profileLyricsStatCount(opts: {
  isOwnProfile: boolean
  serverPostsCount: number | null
  publicPostsLoaded: number
  ownerTabCount: number
  /** Profile or posts bundle not ready — avoid showing 0 before data arrives. */
  pending?: boolean
}): number | null {
  if (opts.pending) {
    if (opts.isOwnProfile) {
      if (opts.serverPostsCount !== null) return opts.serverPostsCount
      if (opts.ownerTabCount > 0) return opts.ownerTabCount
      return null
    }
    if (opts.publicPostsLoaded > 0) return opts.publicPostsLoaded
    if (opts.serverPostsCount !== null) return opts.serverPostsCount
    return null
  }
  if (opts.isOwnProfile) {
    return opts.serverPostsCount ?? opts.ownerTabCount
  }
  return opts.publicPostsLoaded
}