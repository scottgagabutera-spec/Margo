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