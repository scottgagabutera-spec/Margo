import type { MemoryPublic } from './types'
import { memoryIsStoryDisplay } from './memory-display-kind'

export type MemoryFilterKind = 'all' | 'photo' | 'video' | 'story'

export function memoryHasVideo(memory: MemoryPublic): boolean {
  return memory.photos.some((p) => p.mediaType === 'video')
}

export function memoryMatchesFilter(memory: MemoryPublic, filter: MemoryFilterKind): boolean {
  if (filter === 'all') return true
  if (filter === 'story') return memoryIsStoryDisplay(memory)
  if (filter === 'video') return memoryHasVideo(memory)
  if (filter === 'photo') {
    return memory.photos.some((p) => p.mediaType === 'image') && !memoryHasVideo(memory)
  }
  return true
}