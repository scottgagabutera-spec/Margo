/**
 * After tab-return snapshot boot, useNewItemsBuffer can treat the first full
 * feed fetch as hundreds of "brand new" ids vs a ~20-post displayed seed.
 * Sync buffer when still at top of feed after initial load completes.
 */

export function shouldSyncBufferAfterSnapshotBoot(input: {
  hadSnapshotPosts: boolean
  loading: boolean
  scrollTopPx: number
  scrollTopThresholdPx?: number
}): boolean {
  if (!input.hadSnapshotPosts || input.loading) return false
  const threshold = input.scrollTopThresholdPx ?? 40
  return input.scrollTopPx < threshold
}

/**
 * After tab return, the visible list is seeded from a ~20-post snapshot while
 * usePosts eventually holds the full feed page. useNewItemsBuffer treats every
 * id outside the seed as "pending head" — correct for live arrivals, wrong for
 * catalog catch-up. When the live list is a strict superset of the snapshot
 * ids, merge the full live list regardless of scroll position.
 */
export function shouldApplySnapshotFeedCatchUp(input: {
  snapshotPostIds: string[]
  livePostIds: string[]
}): boolean {
  if (input.snapshotPostIds.length === 0) return false
  if (input.livePostIds.length <= input.snapshotPostIds.length) return false
  const live = new Set(input.livePostIds)
  return input.snapshotPostIds.every((id) => live.has(id))
}

type CatchUpRow = { id: string; timestamp?: number }

/** Head arrivals newer than the visible list become pending; older ids are catalog catch-up. */
export function shouldTreatBrandNewAsCatalogCatchUp(
  displayed: CatchUpRow[],
  brandNew: CatchUpRow[],
): boolean {
  if (displayed.length === 0 || brandNew.length === 0) return false
  const prevMax = Math.max(0, ...displayed.map((p) => p.timestamp ?? 0))
  return brandNew.every((p) => (p.timestamp ?? 0) <= prevMax)
}