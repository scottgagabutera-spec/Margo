import type { PromotePlatform } from '@/lib/promote/types'

export type PromotePublishingStepStatus = 'waiting' | 'uploading' | 'done' | 'failed'

export type PromotePublishingSheetState = {
  open: boolean
  videoStatus: PromotePublishingStepStatus
  videoPercent: number | null
  youtubeStatus: PromotePublishingStepStatus
  tiktokStatus: PromotePublishingStepStatus
}

const PUBLISH_BUSY_PREFIXES = [
  'Saving choices',
  'Creating Moment',
  'Creating video',
  'Creating TikTok',
  'Uploading video',
  'Uploading TikTok',
  'Publishing to',
]

export function isPromotePublishBusy(busy: string | null): boolean {
  if (!busy) return false
  if (busy === 'Approving…' || busy === 'Rejecting…' || busy === 'Removing…') return false
  return PUBLISH_BUSY_PREFIXES.some((p) => busy.startsWith(p) || busy.includes('%'))
}

export function derivePromotePublishingSheetState(input: {
  busy: string | null
  publishYouTube: boolean
  publishTikTok: boolean
}): PromotePublishingSheetState {
  const { busy, publishYouTube, publishTikTok } = input
  const closed: PromotePublishingSheetState = {
    open: false,
    videoStatus: 'waiting',
    videoPercent: null,
    youtubeStatus: 'waiting',
    tiktokStatus: 'waiting',
  }
  if (!busy || !isPromotePublishBusy(busy)) return closed
  const label = busy

  let videoStatus: PromotePublishingStepStatus = 'uploading'
  let videoPercent: number | null = null
  let youtubeStatus: PromotePublishingStepStatus = publishYouTube ? 'waiting' : 'waiting'
  let tiktokStatus: PromotePublishingStepStatus = publishTikTok ? 'waiting' : 'waiting'

  const percentMatch = label.match(/(\d{1,3})%/)
  if (percentMatch) {
    videoPercent = Math.min(100, Number.parseInt(percentMatch[1] ?? '0', 10))
    videoStatus = 'uploading'
  }

  if (label.startsWith('Saving choices')) {
    videoStatus = 'waiting'
  } else if (
    label.startsWith('Creating Moment')
    || label.startsWith('Creating video')
    || label.startsWith('Creating TikTok')
    || label.includes('%')
  ) {
    videoStatus = 'uploading'
  } else if (label.startsWith('Uploading video')) {
    videoStatus = 'done'
    if (publishYouTube) youtubeStatus = 'uploading'
  } else if (label.startsWith('Uploading TikTok')) {
    videoStatus = 'done'
    if (publishYouTube) youtubeStatus = 'done'
    if (publishTikTok) tiktokStatus = 'uploading'
  } else if (label.startsWith('Publishing to')) {
    videoStatus = 'done'
    if (publishYouTube) youtubeStatus = 'uploading'
    if (publishTikTok) tiktokStatus = publishYouTube ? 'waiting' : 'uploading'
  }

  return {
    open: true,
    videoStatus,
    videoPercent,
    youtubeStatus: publishYouTube ? youtubeStatus : 'waiting',
    tiktokStatus: publishTikTok ? tiktokStatus : 'waiting',
  }
}

export function partialPublishCtaLabel(
  targets: { platform: PromotePlatform; status: string }[],
): string | null {
  const yt = targets.find((t) => t.platform === 'youtube')
  const tt = targets.find((t) => t.platform === 'tiktok')
  const ytDone = yt?.status === 'published'
  const ttPending =
    !tt
    || tt.status === 'pending'
    || tt.status === 'failed'
    || tt.status === 'publishing'
  if (ytDone && ttPending) return 'Also publish to TikTok'
  const ttDone = tt?.status === 'published'
  const ytPending =
    !yt
    || yt.status === 'pending'
    || yt.status === 'failed'
    || yt.status === 'publishing'
  if (ttDone && ytPending) return 'Also publish to YouTube'
  return null
}