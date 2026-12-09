import type { MemoryPublic } from '@/lib/memory/types'
import { memoryKindBadge, memoryVideoDurationLabel } from '@/lib/memory/tile-labels'

/** Top-left media chip: kind label; videos show duration (e.g. 0:39). */
export function memoryKindChipLabel(memory: MemoryPublic): string {
  const badge = memoryKindBadge(memory)
  if (badge === 'Video') {
    const duration = memoryVideoDurationLabel(memory)
    if (duration) return duration
  }
  return badge
}

export function memoryKindChipShowsPlay(memory: MemoryPublic): boolean {
  return memoryKindBadge(memory) === 'Video'
}