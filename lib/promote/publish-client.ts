import type { MargoMoment } from '@/lib/moment/types'
import { getOrCreateMomentVideoFile } from '@/lib/moment-export/save-moment-video'
import { readPromoteResponse } from '@/lib/promote/publish-error'
import type { PromotePlatform } from '@/lib/promote/types'
import type { TikTokPublishPostWire } from '@/lib/promote/tiktok-publish-post'
import { getBrowserAccessToken } from '@/lib/supabase/client'
import { shortId8FromUuid } from '@/lib/r2/r2-object-naming'

function sessionUserIdFromMemoryToken(): string | null {
  const token = getBrowserAccessToken()
  if (!token) return null
  const payload = token.split('.')[1]
  if (!payload) return null
  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
    const json = JSON.parse(atob(normalized + pad)) as { sub?: unknown }
    return typeof json.sub === 'string' ? json.sub : null
  } catch {
    return null
  }
}

export type PromotePublishPrivacyPayload = {
  youtubePrivacy?: 'public' | 'unlisted' | 'private'
}

export type PromotePublishPlatformsPayload = {
  youtube: boolean
  tiktok: boolean
}

export type PromotePublishPayload = PromotePublishPrivacyPayload & {
  platforms: PromotePublishPlatformsPayload
  tiktokPost?: TikTokPublishPostWire
}

async function requestStagingPresign(
  queueId: string,
  variant: 'default' | 'tiktok_clean',
): Promise<{
  url: string
  headers: Record<string, string>
  key: string
  expiresAt: string
  maxBytes: number
}> {
  const presignRes = await fetch(`/api/promote/queue/${queueId}/stage-upload-url`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(variant === 'tiktok_clean' ? { variant: 'tiktok_clean' } : {}),
  })
  if (!presignRes.ok) {
    let detail = presignRes.statusText
    try {
      const j = (await presignRes.json()) as { error?: string }
      if (j.error) detail = j.error
    } catch { /* ignore */ }
    throw new Error(detail || 'Could not get upload URL')
  }
  return (await presignRes.json()) as {
    url: string
    headers: Record<string, string>
    key: string
    expiresAt: string
    maxBytes: number
  }
}

function assertStagingKeyAllowed(key: string, userId: string): void {
  const uid8 = shortId8FromUuid(userId)
  const legacyFlatPrefix = `Margo/promote/staging/${userId}/`
  const isArtistStaging =
    key.startsWith('Margo/artists/')
    && key.includes(`-${uid8}/`)
    && key.includes('/promote/staging/')
  const isLegacyFlat = key.startsWith(legacyFlatPrefix)
  const isLegacyReadable =
    key.startsWith('Margo/promote/staging/')
    && !key.startsWith(legacyFlatPrefix)
    && key.includes(`-${uid8}/`)
  if (!key.endsWith('.mp4') || (!isArtistStaging && !isLegacyFlat && !isLegacyReadable)) {
    throw new Error('Upload URL key mismatch — try again')
  }
}

async function putStagingFile(
  presigned: { url: string; headers: Record<string, string>; key: string; maxBytes: number },
  file: File,
  userId: string,
  signal?: AbortSignal,
): Promise<void> {
  assertStagingKeyAllowed(presigned.key, userId)
  if (file.size > presigned.maxBytes) {
    throw new Error(`Video is too large (max ${Math.round(presigned.maxBytes / (1024 * 1024))} MB)`)
  }
  const putRes = await fetch(presigned.url, {
    method: 'PUT',
    body: file,
    headers: presigned.headers,
    signal,
  })
  if (!putRes.ok) {
    throw new Error(`Could not upload video to storage: ${putRes.status} ${putRes.statusText}`)
  }
}

/**
 * Browser encode + R2 stage + server publish.
 * YouTube uses the standard mark export. TikTok uses a mark-free export when selected.
 */
export async function publishQueueMomentVideo(
  queueId: string,
  moment: MargoMoment,
  onProgress?: (message: string) => void,
  signal?: AbortSignal,
  payload?: PromotePublishPayload,
): Promise<{ videoUrl: string; videoId: string; encodePasses: number }> {
  if (signal?.aborted) throw new DOMException('Publish cancelled', 'AbortError')

  const platforms = payload?.platforms ?? { youtube: true, tiktok: false }
  const publishYouTube = platforms.youtube
  const publishTikTok = platforms.tiktok

  if (!publishYouTube && !publishTikTok) {
    throw new Error('Select at least one platform to publish.')
  }

  if (publishTikTok && !payload?.tiktokPost) {
    throw new Error('Complete TikTok posting choices before publishing.')
  }

  let encodePasses = 0
  let primaryFile: File
  let tiktokFile: File | null = null

  if (publishYouTube) {
    const rendered = await getOrCreateMomentVideoFile(moment, onProgress, signal)
    if (!rendered) throw new Error('Video export is not available on this device')
    encodePasses += rendered.fromCache ? 0 : 1
    primaryFile = rendered.file
  } else {
    const rendered = await getOrCreateMomentVideoFile(
      moment,
      onProgress,
      signal,
      { hideMark: true },
    )
    if (!rendered) throw new Error('Video export is not available on this device')
    encodePasses += rendered.fromCache ? 0 : 1
    primaryFile = rendered.file
  }

  if (publishYouTube && publishTikTok) {
    onProgress?.('Creating TikTok video…')
    const tiktokRendered = await getOrCreateMomentVideoFile(
      moment,
      onProgress,
      signal,
      { hideMark: true },
    )
    if (!tiktokRendered) throw new Error('Video export is not available on this device')
    encodePasses += tiktokRendered.fromCache ? 0 : 1
    tiktokFile = tiktokRendered.file
  }

  const userId = sessionUserIdFromMemoryToken()
  if (!userId) throw new Error('You must be signed in to publish')

  onProgress?.(`Uploading video (${Math.max(1, Math.round(primaryFile.size / (1024 * 1024)))} MB)…`)

  let stagingKey: string
  let tiktokStagingKey: string | undefined

  try {
  const presigned = await requestStagingPresign(queueId, 'default')
  await putStagingFile(presigned, primaryFile, userId, signal)
  stagingKey = presigned.key

  if (publishYouTube && publishTikTok && tiktokFile) {
    onProgress?.('Uploading TikTok video…')
    const presignedTikTok = await requestStagingPresign(queueId, 'tiktok_clean')
    await putStagingFile(presignedTikTok, tiktokFile, userId, signal)
    tiktokStagingKey = presignedTikTok.key
  }
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Could not upload staged video')
  }

  onProgress?.('Publishing to connected platforms…')
  if (signal?.aborted) throw new DOMException('Publish cancelled', 'AbortError')

  let res: Response
  try {
    res = await fetch(`/api/promote/queue/${queueId}/publish`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stagingKey,
        tiktokStagingKey,
        youtubePrivacy: payload?.youtubePrivacy,
        tiktokPost: payload?.tiktokPost,
      }),
      signal,
    })
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err
    throw new Error(
      `Publish request never completed: ${err instanceof Error ? err.message : 'network error'}. ` +
      'Publish was not completed.',
    )
  }

  const result = await readPromoteResponse(res)
  if (!result.ok) throw new Error(result.error)

  const videoUrl = typeof result.body.videoUrl === 'string' ? result.body.videoUrl : ''
  const videoId = typeof result.body.videoId === 'string' ? result.body.videoId : ''
  if (!videoUrl || !videoId) {
    throw new Error('Publish succeeded but the response was missing videoUrl/videoId')
  }
  return { videoUrl, videoId, encodePasses }
}

export function platformsPayloadFromSelection(
  selected: PromotePlatform[],
): PromotePublishPlatformsPayload {
  return {
    youtube: selected.includes('youtube'),
    tiktok: selected.includes('tiktok'),
  }
}