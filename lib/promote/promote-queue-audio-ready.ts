import type { PromoteQueueRow } from '@/lib/promote/types'

export type PromoteQueueAudioEntry = {
  songId: string | null
  audioUrl: string | null
  snippetStart: number | null
  snippetEnd: number | null
}

export function promoteQueueAudioMapKey(item: Pick<PromoteQueueRow, 'sourcePostId' | 'id'>): string {
  return item.sourcePostId ?? item.id
}

export function getPromoteQueueAudioEntry(
  item: Pick<PromoteQueueRow, 'sourcePostId' | 'id'>,
  audioByPost: Record<string, PromoteQueueAudioEntry>,
): PromoteQueueAudioEntry | undefined {
  return audioByPost[promoteQueueAudioMapKey(item)]
}

/**
 * True after the studio promote page has finished hydrating audio/snippet data
 * and this queue item has a usable URL + window (not an empty audio map).
 */
export function isPromoteQueueAudioReady(
  item: Pick<
    PromoteQueueRow,
    'sourcePostId' | 'id' | 'snippetStartSec' | 'snippetEndSec'
  >,
  audioByPost: Record<string, PromoteQueueAudioEntry>,
  audioByPostHydrated: boolean,
): boolean {
  if (!audioByPostHydrated) return false
  const entry = getPromoteQueueAudioEntry(item, audioByPost)
  if (!entry?.audioUrl?.trim()) return false
  const start = entry.snippetStart ?? item.snippetStartSec
  const end = entry.snippetEnd ?? item.snippetEndSec
  if (start == null || end == null) return false
  return end > start
}