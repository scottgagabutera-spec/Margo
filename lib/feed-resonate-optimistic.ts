/** Pure helpers for feed post resonate optimistic count + Realtime merge. */

export const RESONATE_SETTLE_MS = 3000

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
  optimisticTarget?: number | undefined
}

export type ResonateRealtimeMergeResult = {
  resonateCount: number | undefined
  pendingServer?: number
}

/** While a local write is in flight, buffer server resonate_count; never apply stale contradicting values. */
export function mergeResonateRealtimeUpdate(
  input: ResonateRealtimeMergeInput,
): ResonateRealtimeMergeResult {
  const { priorResonateCount, serverResonateCount, writeInflight, optimisticTarget } = input
  if (writeInflight) {
    if (serverResonateCount != null) {
      if (
        optimisticTarget != null
        && serverResonateCount !== optimisticTarget
      ) {
        return { resonateCount: priorResonateCount, pendingServer: serverResonateCount }
      }
      return { resonateCount: priorResonateCount, pendingServer: serverResonateCount }
    }
    return { resonateCount: priorResonateCount }
  }
  return {
    resonateCount: serverResonateCount ?? priorResonateCount,
  }
}

export function resolveResonateAfterWrite(input: {
  optimistic: number | undefined
  pendingServer: number | undefined
  optimisticTarget: number | undefined
  wroteAt: number
  now?: number
}): number | undefined {
  const now = input.now ?? Date.now()
  const withinSettle = now - input.wroteAt < RESONATE_SETTLE_MS
  if (input.pendingServer == null) return input.optimistic
  if (input.optimisticTarget != null) {
    if (input.pendingServer === input.optimisticTarget) return input.pendingServer
    if (withinSettle) return input.optimistic
  }
  if (withinSettle && input.optimistic != null) return input.optimistic
  return input.pendingServer
}

export function shouldIgnoreResonateRealtime(input: {
  serverCount: number | undefined
  optimisticTarget: number | undefined
  writeInflight: boolean
  wroteAt: number | null
  now?: number
}): boolean {
  if (!input.writeInflight || input.serverCount == null || input.optimisticTarget == null) return false
  const now = input.now ?? Date.now()
  if (input.wroteAt != null && now - input.wroteAt < RESONATE_SETTLE_MS) {
    return input.serverCount !== input.optimisticTarget
  }
  return false
}