/** Shared compact count for views, resonates, replies (memories + feed surfaces). */
export function formatCount(count: number): string {
  if (!Number.isFinite(count) || count < 0) return '0'
  const n = Math.floor(count)
  if (n < 1000) return String(n)
  if (n < 10_000) {
    const k = n / 1000
    return `${k.toFixed(1).replace(/\.0$/, '')}K`
  }
  if (n < 1_000_000) {
    return `${Math.round(n / 1000)}K`
  }
  if (n < 10_000_000) {
    const m = n / 1_000_000
    return `${m.toFixed(1).replace(/\.0$/, '')}M`
  }
  return `${Math.round(n / 1_000_000)}M`
}