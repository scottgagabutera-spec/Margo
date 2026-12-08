import { memoryHasVideo } from '@/lib/memory/memory-filter-kind'
import type { MemoryPublic } from '@/lib/memory/types'

export type MemoryDisplayKind = 'video' | 'photo' | 'story'

/** Badge/layout kind from creator intent: uploaded media vs words/song-only (entry kind is not stored). */
export function memoryDisplayKind(memory: MemoryPublic): MemoryDisplayKind {
  if (memoryHasVideo(memory)) return 'video'
  const hasUploadedMedia = memory.photos.some((p) => p.mediaType === 'image' || p.mediaType === 'video')
  if (hasUploadedMedia) return 'photo'
  return 'story'
}

export function memoryIsStoryDisplay(memory: MemoryPublic): boolean {
  return memoryDisplayKind(memory) === 'story'
}