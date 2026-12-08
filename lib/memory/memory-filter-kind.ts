import type { MemoryPublic } from './types'
import { memoryIsWordsOnly } from './display-caption'

export type MemoryFilterKind = 'all' | 'photo' | 'video' | 'story'

export function memoryHasVideo(memory: MemoryPublic): boolean {
  return memory.photos.some((p) => p.mediaType === 'video')
}

export function memoryMatchesFilter(memory: MemoryPublic, filter: MemoryFilterKind): boolean {
  if (filter === 'all') return true
  if (filter === 'story') return memoryIsWordsOnly(memory)
  if (filter === 'video') return memoryHasVideo(memory)
  if (filter === 'photo') {
    return memory.photos.some((p) => p.mediaType !== 'video') && !memoryIsWordsOnly(memory)
  }
  return true
}