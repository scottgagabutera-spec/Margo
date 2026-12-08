/** Compact display for memory view counts (no fake numbers). */
export function formatMemoryViewCount(count: number): string {
  if (!Number.isFinite(count) || count < 1) return '0'
  if (count < 1000) return String(count)
  if (count < 1_000_000) {
    const k = count / 1000
    return k >= 100 ? `${Math.round(k)}K` : `${k.toFixed(1).replace(/\.0$/, '')}K`
  }
  const m = count / 1_000_000
  return `${m.toFixed(1).replace(/\.0$/, '')}M`
}