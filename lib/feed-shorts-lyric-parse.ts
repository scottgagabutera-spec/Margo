import { splitIntentionalParagraphs } from './moment-export/layout/text-layout.ts'

export type FeedShortsLyricRowRole = 'primary' | 'auxiliary'

export type FeedShortsLyricSourceRow = {
  text: string
  role: FeedShortsLyricRowRole
}

const PAREN_SUFFIX =
  /^(.+?)\s*[（(]([^）)]+)[）)]\s*$/

/** Predominantly Latin script — romanization / translation candidates (pair with non-Latin previous line). */
export function isLikelyAuxiliaryScriptLine(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  let latin = 0
  let other = 0
  for (const ch of trimmed) {
    if (/\s/.test(ch)) continue
    if (/[\p{Script=Latin}\p{M}0-9'’.,!?…\-:;]/u.test(ch)) latin += 1
    else other += 1
  }
  if (latin === 0) return false
  return other === 0 || latin >= other * 2
}

/** Non-Latin primary script (any non-Latin letter). */
export function isNonLatinScriptLine(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  for (const ch of trimmed) {
    if (/\s/.test(ch)) continue
    if (!/[\p{Script=Latin}\p{M}0-9'’.,!?…\-:;]/u.test(ch)) return true
  }
  return false
}

const MIN_PRIMARY_SPLIT_CHARS = 10

/** Share of words that start with an uppercase letter (Title Case–heavy lines). */
export function titleCaseLeadingWordRatio(line: string): number {
  const words = line.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return 0
  let caps = 0
  for (const w of words) {
    if (/^[A-ZÀ-ÖØ-Þ]/.test(w)) caps += 1
  }
  return caps / words.length
}

/**
 * One inline non-Latin prefix + Latin suffix on the same physical line (catalog windows).
 * e.g. "वो कभी नहीं गया Wo kabhi nahin gaya"
 */
export function splitInlineLatinAfterNonLatin(
  text: string,
): { primary: string; latin: string } | null {
  const trimmed = text.trim()
  const match = trimmed.match(/^(.+?)(\s+)([\p{Script=Latin}][\s\S]*)$/u)
  if (!match) return null
  const primary = match[1].trim()
  const latin = match[3].trim()
  if (!primary || !latin) return null
  if (!isNonLatinScriptLine(primary)) return null
  if (!isLikelyAuxiliaryScriptLine(latin)) return null
  return { primary, latin }
}

/**
 * Split a single long line before one interior capital (e.g. "...time Still you...").
 * Skips Title Case–heavy lines; at most two primary segments; both ≥10 chars.
 */
export function splitLongPrimaryAtCapitalBoundaries(line: string): string[] {
  const trimmed = line.trim()
  if (trimmed.length <= 28) return [line]
  if (titleCaseLeadingWordRatio(trimmed) >= 0.5) return [line]

  const splits: number[] = []
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] !== ' ') continue
    let j = i + 1
    while (j < trimmed.length && trimmed[j] === ' ') j += 1
    if (j >= trimmed.length) continue
    if (!/[A-ZÀ-ÖØ-Þ]/.test(trimmed[j])) continue
    const before = trimmed.slice(0, i).trimEnd()
    const after = trimmed.slice(j).trimStart()
    if (!before.length || !/[a-zà-öø-ÿ]$/.test(before)) continue
    if (/^I(\s|$|[',.!?])/.test(after)) continue
    if (before.length < MIN_PRIMARY_SPLIT_CHARS || after.length < MIN_PRIMARY_SPLIT_CHARS) continue
    splits.push(i)
    i = j
  }

  if (!splits.length) return [line]
  const mid = trimmed.length / 2
  let best = splits[0]
  let bestDist = Math.abs(best - mid)
  for (const s of splits) {
    const d = Math.abs(s - mid)
    if (d < bestDist) {
      best = s
      bestDist = d
    }
  }
  const left = trimmed.slice(0, best).trimEnd()
  const right = trimmed.slice(best).trimStart()
  if (left.length < MIN_PRIMARY_SPLIT_CHARS || right.length < MIN_PRIMARY_SPLIT_CHARS) return [line]
  return [left, right]
}

function pushPrimaryRows(rows: FeedShortsLyricSourceRow[], text: string): void {
  const segments = splitLongPrimaryAtCapitalBoundaries(text)
  for (const seg of segments) {
    rows.push({ text: seg, role: 'primary' })
  }
}

/**
 * Split moment text into display rows without rewriting lyrics.
 * Parenthetical glosses become auxiliary; non-Latin → Latin pairs become auxiliary (2a).
 */
export function parseFeedShortsLyricRows(lyric: string): FeedShortsLyricSourceRow[] {
  const physical = splitIntentionalParagraphs(lyric)
  const rows: FeedShortsLyricSourceRow[] = []
  for (const line of physical) {
    if (line === '') {
      rows.push({ text: '', role: 'primary' })
      continue
    }
    const paren = line.match(PAREN_SUFFIX)
    if (paren) {
      pushPrimaryRows(rows, paren[1])
      rows.push({ text: paren[2], role: 'auxiliary' })
      continue
    }
    const inlineLatin = splitInlineLatinAfterNonLatin(line)
    if (inlineLatin) {
      rows.push({ text: inlineLatin.primary, role: 'primary' })
      rows.push({ text: inlineLatin.latin, role: 'auxiliary' })
      continue
    }
    const prev = rows[rows.length - 1]
    const latinAfterNonLatin =
      prev
      && prev.role === 'primary'
      && prev.text.trim() !== ''
      && isNonLatinScriptLine(prev.text)
      && isLikelyAuxiliaryScriptLine(line)
    if (latinAfterNonLatin) {
      rows.push({ text: line, role: 'auxiliary' })
      continue
    }
    pushPrimaryRows(rows, line)
  }
  return rows
}