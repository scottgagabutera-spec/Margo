/** Pure gates for Feed Lyrics paint — unit-tested, no React. */

export function shouldShowFeedSkeleton(input: {
  loading: boolean
  postsLength: number
  seeded: boolean
  hasCachedFeedPosts: boolean
  hasSnapshotPosts?: boolean
}): boolean {
  if (
    input.postsLength > 0
    || input.seeded
    || input.hasCachedFeedPosts
    || input.hasSnapshotPosts
  ) return false
  return input.loading
}

/** True when memory promo blocks (pictures / story / memory) may be inserted into the mix. */
export function shouldIncludeMemoryPromoBlocks(input: {
  signedIn: boolean
  ownMemoryCount: number | null
  deferPromoInsert: boolean
}): boolean {
  if (!input.signedIn) return true
  if (input.ownMemoryCount === null) return false
  return !input.deferPromoInsert
}

/**
 * After the user sees lyric posts while the memory count is still unknown,
 * defer promo inserts until the next feed load (avoids shifting content above scroll).
 */
export function shouldDeferMemoryPromoInsert(input: {
  listReady: boolean
  lyricPostCount: number
  signedIn: boolean
  ownMemoryCount: number | null
}): boolean {
  return (
    input.signedIn
    && input.listReady
    && input.lyricPostCount > 0
    && input.ownMemoryCount === null
  )
}