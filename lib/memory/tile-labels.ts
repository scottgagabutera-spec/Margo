import { memoryHasVideo } from '@/lib/memory/memory-filter-kind'
import { memoryTileKind } from '@/lib/memory/memory-tile-kind'
import type { MemoryPublic } from '@/lib/memory/types'

export type MemoryKindBadge = 'Video' | 'Photo' | 'Story'

export function memoryKindBadge(memory: MemoryPublic): MemoryKindBadge {
  if (memoryHasVideo(memory)) return 'Video'
  if (memoryTileKind(memory) === 'story') return 'Story'
  return 'Photo'
}

export function memoryVideoDurationLabel(memory: MemoryPublic): string | null {
  const video = memory.photos.find((p) => p.mediaType === 'video')
  if (!video?.durationSec || video.durationSec <= 0) return null
  const m = Math.floor(video.durationSec / 60)
  const s = Math.floor(video.durationSec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export function memoryPhotoCountLabel(memory: MemoryPublic): string | null {
  const images = memory.photos.filter((p) => p.mediaType === 'image')
  if (images.length <= 1) return null
  return `1/${images.length}`
}