import type { MemoryPublic } from '@/lib/memory/types'

const AUTHOR_LIMIT = 24

/** One bounded fetch for Memories tab author filter. */
export async function fetchMemoriesByUsername(username: string): Promise<MemoryPublic[]> {
  const q = new URLSearchParams({ username, limit: String(AUTHOR_LIMIT) })
  const res = await fetch(`/api/memories?${q}`)
  if (!res.ok) return []
  const data = (await res.json()) as { memories?: MemoryPublic[] }
  return data.memories ?? []
}