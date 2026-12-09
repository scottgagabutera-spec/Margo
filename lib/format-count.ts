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

/** Hub tiles, notification badges — integers only, capped at 99+. */
export function formatCountBadge(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return ''
  const n = Math.floor(count)
  if (n > 99) return '99+'
  return String(n)
}

/** Echoes surfaces: count + "answer(s)" with shared compact numerals. */
export function formatAnswerCountLabel(count: number): string {
  const n = Math.max(0, Math.floor(count))
  return `${formatCount(n)} ${n === 1 ? 'answer' : 'answers'}`
}

/** Echoes slim card / feed strip (e.g. "1.2K answered"). */
export function formatAnswerCountCompact(count: number, suffix = 'answered'): string {
  const n = Math.max(0, Math.floor(count))
  if (!suffix) return formatCount(n)
  return `${formatCount(n)} ${suffix}`
}

/** Profile stat numbers; null/undefined renders placeholder without layout jump when paired with stat value CSS. */
export function formatProfileStatCount(count: number | null | undefined): string {
  if (count === null || count === undefined) return '—'
  return formatCount(count)
}