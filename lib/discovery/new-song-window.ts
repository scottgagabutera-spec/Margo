/** Live songs in this window get first placement in Discover default ordering. */
export const NEW_SONG_WINDOW_DAYS = 14

const MS_PER_DAY = 86_400_000

export function isInNewSongWindow(
  createdAt: string | Date | null | undefined,
  now: Date,
): boolean {
  if (createdAt == null || createdAt === '') return false
  const created = typeof createdAt === 'string' ? new Date(createdAt) : createdAt
  const t = created.getTime()
  if (Number.isNaN(t)) return false
  const windowStart = now.getTime() - NEW_SONG_WINDOW_DAYS * MS_PER_DAY
  return t >= windowStart && t <= now.getTime()
}

function newestFirstByCreatedAt<T>(
  a: T,
  b: T,
  getCreatedAt: (item: T) => string | Date | null | undefined,
): number {
  const ta = new Date(getCreatedAt(a) ?? 0).getTime()
  const tb = new Date(getCreatedAt(b) ?? 0).getTime()
  return tb - ta
}

/**
 * New-window items first (newest first), then the rest in their prior order.
 * Finishes with a deterministic owner interleave pass (no randomness).
 */
export function applyNewSongWindowOrder<T>(
  items: T[],
  getCreatedAt: (item: T) => string | Date | null | undefined,
  getOwnerId: (item: T) => string,
  now: Date,
): T[] {
  if (items.length <= 1) return [...items]

  const inWindow: T[] = []
  const rest: T[] = []
  for (const item of items) {
    if (isInNewSongWindow(getCreatedAt(item), now)) inWindow.push(item)
    else rest.push(item)
  }

  inWindow.sort((a, b) => newestFirstByCreatedAt(a, b, getCreatedAt))
  return interleaveAdjacentOwners([...inWindow, ...rest], getOwnerId)
}

/**
 * When two adjacent items share an owner, swap with the nearest later different-owner
 * item if one exists. Stable and deterministic.
 */
export function interleaveAdjacentOwners<T>(
  items: T[],
  getOwnerId: (item: T) => string,
): T[] {
  if (items.length <= 1) return [...items]
  const out = [...items]

  const ownerKey = (index: number) => {
    const raw = getOwnerId(out[index])?.trim()
    return raw || `__anonymous_${index}`
  }

  for (let i = 1; i < out.length; i += 1) {
    if (ownerKey(i) !== ownerKey(i - 1)) continue
    let swapped = false
    for (let j = i + 1; j < out.length; j += 1) {
      if (ownerKey(j) !== ownerKey(i - 1)) {
        const tmp = out[i]
        out[i] = out[j]
        out[j] = tmp
        swapped = true
        break
      }
    }
    if (!swapped) {
      // No alternative — keep adjacent same-owner pair.
    }
  }
  return out
}