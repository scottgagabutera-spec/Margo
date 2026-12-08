/** Single active muted preview on Memories grid tab. */

type Listener = (activeId: string | null) => void

const ratios = new Map<string, number>()
let activeId: string | null = null
const listeners = new Set<Listener>()

function pickActive(): string | null {
  let best: string | null = null
  let bestRatio = 0.45
  for (const [id, ratio] of ratios) {
    if (ratio > bestRatio) {
      best = id
      bestRatio = ratio
    }
  }
  return best
}

function notify() {
  const next = pickActive()
  if (next === activeId) return
  activeId = next
  for (const fn of listeners) fn(activeId)
}

export function reportMemoryGridTileVisibility(memoryId: string, ratio: number) {
  if (ratio <= 0) ratios.delete(memoryId)
  else ratios.set(memoryId, ratio)
  notify()
}

export function subscribeMemoryGridVideoPreview(listener: Listener): () => void {
  listeners.add(listener)
  listener(activeId)
  return () => listeners.delete(listener)
}

export function clearMemoryGridVideoPreview() {
  ratios.clear()
  activeId = null
  for (const fn of listeners) fn(null)
}

export function readActiveMemoryGridPreview(): string | null {
  return activeId
}