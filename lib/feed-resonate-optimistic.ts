/** Pure helpers for feed post resonate optimistic count + Realtime merge. */

export function resonateCountAfterDelta(
  current: number | undefined,
  delta: number,
): number {
  return Math.max(0, (current ?? 0) + delta)
}

export function resonateDeltaForToggle(alreadyResonated: boolean): number {
  return alreadyResonated ? -1 : 1
}

export type ResonateRealtimeMergeInput = {
  priorResonateCount: number | undefined
  serverResonateCount: number | undefined
  writeInflight: boolean
}

export type ResonateRealtimeMergeResult = {
  resonateCount: number | undefined
  pendingServer?: number
}

/** While a local write is in flight, buffer server resonate_count for apply in finally. */
export function mergeResonateRealtimeUpdate(
  input: ResonateRealtimeMergeInput,
): ResonateRealtimeMergeResult {
  const { priorResonateCount, serverResonateCount, writeInflight } = input
  if (writeInflight) {
    if (serverResonateCount != null) {
      return { resonateCount: priorResonateCount, pendingServer: serverResonateCount }
    }
    return { resonateCount: priorResonateCount }
  }
  return {
    resonateCount: serverResonateCount ?? priorResonateCount,
  }
}

export function resolveResonateAfterWrite(
  optimistic: number | undefined,
  pendingServer: number | undefined,
): number | undefined {
  if (pendingServer == null) return optimistic
  return pendingServer
}