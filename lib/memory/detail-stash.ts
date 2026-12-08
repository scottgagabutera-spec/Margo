import type { MemoryPublic } from '@/lib/memory/types'

const PREFIX = 'margo-memory-stash:'

export function stashMemoryForDetail(memory: MemoryPublic): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(PREFIX + memory.id, JSON.stringify(memory))
  } catch {
    /* quota / private mode */
  }
}

export function readStashedMemory(id: string): MemoryPublic | null {
  if (typeof window === 'undefined' || !id) return null
  try {
    const raw = sessionStorage.getItem(PREFIX + id)
    if (!raw) return null
    return JSON.parse(raw) as MemoryPublic
  } catch {
    return null
  }
}

export function clearStashedMemory(id: string): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.removeItem(PREFIX + id)
  } catch {
    /* */
  }
}