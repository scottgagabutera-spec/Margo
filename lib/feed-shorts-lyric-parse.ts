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

/** Lowercase word end, whitespace, then a capitalized word (interior sentence boundary). */
const CAPITAL_BOUNDARY =
  /(?<=[a-zà-öø-ÿ])\s+(?=[A-ZÀ-ÖØ-Þ])/

/**
 * Split a single long line before an interior capital (e.g. "...time Still you...").
 * Never splits before "I" when it starts a word after lowercase.
 */
export function splitLongPrimaryAtCapitalBoundaries(line: string): string[] {
  const trimmed = line.trim()
  if (trimmed.length <= 28) return [line]
  const parts = trimmed.split(CAPITAL_BOUNDARY).map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return [line]
  const merged: string[] = []
  for (const part of parts) {
    if (merged.length > 0 && /^I(\s|$|[',.!?])/.test(part)) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`.replace(/\s+/g, ' ')
    } else {
      merged.push(part)
    }
  }
  return merged.length < 2 ? [line] : merged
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