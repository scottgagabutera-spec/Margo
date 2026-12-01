/** First page size for own-profile author queries (You keepalive). */
export const PROFILE_AUTHOR_POST_LIMIT = 100
/** Older pages — matches feed ocean page size. */
export const PROFILE_AUTHOR_POST_OLDER_SIZE = 40

export function profileAuthorPostsHasMore(loadedCount: number, lastPageSize: number): boolean {
  if (loadedCount === 0) return false
  if (loadedCount < PROFILE_AUTHOR_POST_LIMIT) return false
  return lastPageSize >= PROFILE_AUTHOR_POST_OLDER_SIZE
}