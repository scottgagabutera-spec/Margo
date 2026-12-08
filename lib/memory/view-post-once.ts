const PREFIX = 'margo-memory-view-posted:'

/** Client: at most one POST /view per memory per browser session. */
export function claimMemoryViewPost(memoryId: string): boolean {
  if (typeof window === 'undefined' || !memoryId) return false
  try {
    const key = PREFIX + memoryId
    if (sessionStorage.getItem(key)) return false
    sessionStorage.setItem(key, '1')
    return true
  } catch {
    return true
  }
}