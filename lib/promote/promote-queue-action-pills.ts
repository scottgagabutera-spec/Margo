import type { PromotePlatform, PromoteQueueTargetRow } from '@/lib/promote/types'

export type PromoteApproveSlot = 'approve' | 'approving' | 'approved'
export type PromotePublishSlot = 'disabled' | 'publish' | 'publishing' | 'published' | 'retry'

export function allSelectedTargetsPublished(
  targets: PromoteQueueTargetRow[],
  selected: PromotePlatform[],
): boolean {
  if (selected.length === 0) return false
  return selected.every((platform) => {
    const row = targets.find((t) => t.platform === platform)
    return row?.status === 'published'
  })
}

export function derivePromoteActionPills(input: {
  status: string
  busy: string | null
  publishFailed: boolean
  selectedPlatforms: PromotePlatform[]
  targets: PromoteQueueTargetRow[]
}): { approve: PromoteApproveSlot; publish: PromotePublishSlot } {
  const { status, busy, publishFailed, selectedPlatforms, targets } = input

  let approve: PromoteApproveSlot = 'approve'
  if (busy === 'Approving…') approve = 'approving'
  else if (status !== 'pending_review') approve = 'approved'

  let publish: PromotePublishSlot = 'disabled'
  if (publishFailed) {
    publish = 'retry'
  } else if (
    busy
    && busy !== 'Approving…'
    && busy !== 'Rejecting…'
    && busy !== 'Removing…'
  ) {
    publish = 'publishing'
  } else if (
    status === 'published'
    || (status === 'partial' && allSelectedTargetsPublished(targets, selectedPlatforms))
  ) {
    publish = 'published'
  } else if (status === 'approved' || status === 'partial' || status === 'publishing') {
    publish = 'publish'
  }

  return { approve, publish }
}