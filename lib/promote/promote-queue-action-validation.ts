import { hasPublishableSelection } from '@/lib/promote/queue-item-platforms'
import type { QueueItemPlatformRow } from '@/lib/promote/queue-item-platforms'
import {
  validateTikTokPublishDraftForUi,
  type TikTokPublishPostDraft,
} from '@/lib/promote/tiktok-publish-post'
import type { TikTokCreatorInfo } from '@/lib/promote/tiktok-creator-info'
import type { PromotePlatform } from '@/lib/promote/types'

export type PromoteClientValidationIssue = {
  tab: 'youtube' | 'tiktok'
  field: 'platform' | 'tiktok-title' | 'tiktok-music' | 'tiktok-other'
  message: string
}

export function findFirstPromoteClientIssue(input: {
  platformRows: QueueItemPlatformRow[]
  selectedPlatforms: PromotePlatform[]
  tiktokSelected: boolean
  tiktokDraft: TikTokPublishPostDraft
  tiktokCreator: TikTokCreatorInfo | null
  tiktokClientAudited: boolean
  videoDurationSec: number | null
}): PromoteClientValidationIssue | null {
  if (!hasPublishableSelection(input.platformRows, input.selectedPlatforms)) {
    return {
      tab: 'youtube',
      field: 'platform',
      message: 'Select at least one connected platform that supports this size.',
    }
  }

  if (!input.tiktokSelected) return null

  const validation = validateTikTokPublishDraftForUi(
    input.tiktokDraft,
    input.tiktokCreator,
    input.tiktokClientAudited,
    input.videoDurationSec,
  )
  if (validation.ok) return null

  const first = validation.errors[0] ?? 'Complete TikTok settings before publishing.'
  if (!input.tiktokDraft.title.trim()) {
    return { tab: 'tiktok', field: 'tiktok-title', message: 'Add a title for TikTok.' }
  }
  if (!input.tiktokDraft.consentMusicUsage) {
    return { tab: 'tiktok', field: 'tiktok-music', message: 'Confirm music usage before posting.' }
  }
  return { tab: 'tiktok', field: 'tiktok-other', message: first }
}