import { isAbbreviationPeriod } from './lyric-abbreviation-splits.ts'
import {
  LYRIC_PRESENTATION_CHAR_TIER_A,
  LYRIC_PRESENTATION_CHAR_TIER_B,
  LYRIC_PRESENTATION_LINE_HEIGHT,
  LYRIC_PRESENTATION_MAX_SEMANTIC_ROWS,
  LYRIC_PRESENTATION_PAD_FRAC,
  LYRIC_PRESENTATION_SECONDARY_GAP_EM,
  LYRIC_PRESENTATION_SECONDARY_OPACITY,
  LYRIC_PRESENTATION_SECONDARY_SCALE,
  LYRIC_PRESENTATION_SIZE_CQW_TIER_A,
  LYRIC_PRESENTATION_SIZE_CQW_TIER_B,
  LYRIC_PRESENTATION_SIZE_CQW_TIER_C,
  LYRIC_PRESENTATION_VERTICAL_FRAC,
  lyricPresentationSizeTierCqw,
} from './lyric-presentation-constants.ts'

export type LyricMomentRowRole = 'primary' | 'secondary'
export type LyricMomentProfile = 'feedShorts' | 'stageExport'

export type LyricMomentPresentRow = {
  text: string
  role: LyricMomentRowRole
}

export const FEED_SHORTS_LYRIC_LINE_HEIGHT = LYRIC_PRESENTATION_LINE_HEIGHT
export const FEED_SHORTS_LYRIC_PAD_CQW = LYRIC_PRESENTATION_PAD_FRAC * 100
export const FEED_SHORTS_LYRIC_VERTICAL_FRAC = LYRIC_PRESENTATION_VERTICAL_FRAC
export const FEED_SHORTS_LYRIC_MIN_PX = 18
export const FEED_SHORTS_SECONDARY_SCALE = LYRIC_PRESENTATION_SECONDARY_SCALE
export const FEED_SHORTS_SECONDARY_GAP_EM = LYRIC_PRESENTATION_SECONDARY_GAP_EM
export { LYRIC_PRESENTATION_SECONDARY_OPACITY }
export const FEED_SHORTS_MAX_PRESENT_ROWS = LYRIC_PRESENTATION_MAX_SEMANTIC_ROWS

const LONG_ROW_CHARS = 28
const MIN_FRAGMENT_CHARS = 10
const MIN_CAPITAL_SPLIT_CHARS = 10

const PAREN_SUFFIX = /^(.+?)\s*[（(]([^）)]+)[）)]\s*$/

export function normalizeLyricMomentLineText(raw: string): string {
  return raw.replace(/♪/g, '').replace(/\s+/g, ' ').trim()
}

/** Predominantly Latin script — romanization / translation candidates. */
export function isLikelySecondaryScriptLine(text: string): boolean {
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

export function isNonLatinScriptLine(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  for (const ch of trimmed) {
    if (/\s/.test(ch)) continue
    if (!/[\p{Script=Latin}\p{M}0-9'’.,!?…\-:;]/u.test(ch)) return true
  }
  return false
}

export function titleCaseLeadingWordRatio(line: string): number {
  const words = line.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return 0
  let caps = 0
  for (const w of words) {
    if (/^[A-ZÀ-ÖØ-Þ]/.test(w)) caps += 1
  }
  return caps / words.length
}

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
  if (!isLikelySecondaryScriptLine(latin)) return null
  return { primary, latin }
}

/**
 * Split a long line after `.` `!` `?` when followed by space + capital.
 * Fragments under 10 characters merge into the previous row.
 */
export function splitLongRowAtSentenceEnds(line: string): string[] {
  const trimmed = line.trim()
  if (trimmed.length <= LONG_ROW_CHARS) return [trimmed]

  const segments: string[] = []
  let start = 0
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]
    if (ch !== '.' && ch !== '!' && ch !== '?') continue
    if (ch === '.' && isAbbreviationPeriod(trimmed, i)) continue
    let j = i + 1
    while (j < trimmed.length && trimmed[j] === ' ') j += 1
    if (j >= trimmed.length) continue
    if (!/[A-ZÀ-ÖØ-Þ]/.test(trimmed[j])) continue
    const left = trimmed.slice(start, i + 1).trim()
    if (left) segments.push(left)
    start = j
    i = j - 1
  }
  const tail = trimmed.slice(start).trim()
  if (tail) segments.push(tail)

  if (segments.length <= 1) return [trimmed]

  const merged: string[] = []
  for (const seg of segments) {
    if (seg.length < MIN_FRAGMENT_CHARS && merged.length) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${seg}`.replace(/\s+/g, ' ').trim()
    } else {
      merged.push(seg)
    }
  }
  return merged.length ? merged : [trimmed]
}

/** One interior capital boundary split; Title Case guard; both parts ≥10 chars. */
export function splitLongPrimaryAtCapitalBoundaries(line: string): string[] {
  const trimmed = line.trim()
  if (trimmed.length <= LONG_ROW_CHARS) return [trimmed]
  if (titleCaseLeadingWordRatio(trimmed) >= 0.5) return [trimmed]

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
    if (before.length < MIN_CAPITAL_SPLIT_CHARS || after.length < MIN_CAPITAL_SPLIT_CHARS) continue
    splits.push(i)
    i = j
  }

  if (!splits.length) return [trimmed]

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
  if (left.length < MIN_CAPITAL_SPLIT_CHARS || right.length < MIN_CAPITAL_SPLIT_CHARS) return [trimmed]
  return [left, right]
}

function pushPrimaryFromLine(rows: LyricMomentPresentRow[], text: string): void {
  const sentenceParts = splitLongRowAtSentenceEnds(text)
  for (const part of sentenceParts) {
    const capParts = splitLongPrimaryAtCapitalBoundaries(part)
    for (const seg of capParts) {
      if (rows.length >= FEED_SHORTS_MAX_PRESENT_ROWS) return
      rows.push({ text: seg, role: 'primary' })
    }
  }
}

function capPresentRows(rows: LyricMomentPresentRow[]): LyricMomentPresentRow[] {
  if (rows.length <= FEED_SHORTS_MAX_PRESENT_ROWS) return rows
  return rows.slice(0, FEED_SHORTS_MAX_PRESENT_ROWS)
}

/**
 * Semantic lyric rows for feed Shorts (`feedShorts`). `stageExport` reserved for later.
 */
export function presentLyricMomentRows(
  raw: string,
  profile: LyricMomentProfile = 'feedShorts',
): LyricMomentPresentRow[] {
  if (profile !== 'feedShorts' && profile !== 'stageExport') {
    throw new Error('Lyric moment profile not implemented: ' + profile)
  }

  const physical = raw.split('\n').map((line) => normalizeLyricMomentLineText(line))
  const rows: LyricMomentPresentRow[] = []

  for (const line of physical) {
    if (rows.length >= FEED_SHORTS_MAX_PRESENT_ROWS) break

    if (line === '') {
      rows.push({ text: '', role: 'primary' })
      continue
    }

    const paren = line.match(PAREN_SUFFIX)
    if (paren) {
      pushPrimaryFromLine(rows, paren[1])
      if (rows.length < FEED_SHORTS_MAX_PRESENT_ROWS) {
        rows.push({ text: paren[2].trim(), role: 'secondary' })
      }
      continue
    }

    const inlineLatin = splitInlineLatinAfterNonLatin(line)
    if (inlineLatin) {
      if (rows.length < FEED_SHORTS_MAX_PRESENT_ROWS) {
        rows.push({ text: inlineLatin.primary, role: 'primary' })
      }
      if (rows.length < FEED_SHORTS_MAX_PRESENT_ROWS) {
        rows.push({ text: inlineLatin.latin, role: 'secondary' })
      }
      continue
    }

    const prev = rows[rows.length - 1]
    const latinAfterNonLatin =
      prev
      && prev.role === 'primary'
      && prev.text.trim() !== ''
      && isNonLatinScriptLine(prev.text)
      && isLikelySecondaryScriptLine(line)

    if (latinAfterNonLatin) {
      if (rows.length < FEED_SHORTS_MAX_PRESENT_ROWS) {
        rows.push({ text: line, role: 'secondary' })
      }
      continue
    }

    pushPrimaryFromLine(rows, line)
  }

  return capPresentRows(rows)
}

export function countPrimaryLyricCharacters(rows: LyricMomentPresentRow[]): number {
  return rows
    .filter((row) => row.role === 'primary' && row.text.trim() !== '')
    .reduce((sum, row) => sum + row.text.length, 0)
}

export function countPrimaryLyricCharactersFromRaw(lyric: string): number {
  return countPrimaryLyricCharacters(presentLyricMomentRows(lyric, 'feedShorts'))
}

export function feedShortsLyricSizeTierCqw(charCount: number): number {
  return lyricPresentationSizeTierCqw(charCount)
}

export {
  LYRIC_PRESENTATION_CHAR_TIER_A as FEED_SHORTS_CHAR_TIER_A,
  LYRIC_PRESENTATION_CHAR_TIER_B as FEED_SHORTS_CHAR_TIER_B,
  LYRIC_PRESENTATION_SIZE_CQW_TIER_A as FEED_SHORTS_SIZE_TIER_A,
  LYRIC_PRESENTATION_SIZE_CQW_TIER_B as FEED_SHORTS_SIZE_TIER_B,
  LYRIC_PRESENTATION_SIZE_CQW_TIER_C as FEED_SHORTS_SIZE_TIER_C,
}