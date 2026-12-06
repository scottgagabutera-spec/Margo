const KNOWN_ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'jr',
  'sr',
  'st',
  'vs',
  'etc',
  'prof',
  'rev',
  'hon',
  'gov',
  'sen',
  'rep',
  'gen',
  'col',
  'maj',
  'capt',
  'sgt',
  'lt',
  'pres',
])

/** True when `.` at `dotIndex` ends an abbreviation, not a sentence (Mr., J., etc.). */
export function isAbbreviationPeriod(line: string, dotIndex: number): boolean {
  const before = line.slice(0, dotIndex).trimEnd()
  const token = before.split(/\s+/).pop()?.replace(/[,!?…]+$/g, '') ?? ''
  if (!token) return false
  if (token.length === 1 && /[A-Za-z]/.test(token)) return true
  return KNOWN_ABBREVIATIONS.has(token.toLowerCase())
}