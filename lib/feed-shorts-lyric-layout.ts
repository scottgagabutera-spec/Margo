import { wrapParagraphBalanced } from './moment-export/layout/text-layout.ts'
import type { TextMeasureFn } from './moment-export/layout/types.ts'
import {
  parseFeedShortsLyricRows,
  type FeedShortsLyricRowRole,
  type FeedShortsLyricSourceRow,
} from './feed-shorts-lyric-parse.ts'

export const FEED_SHORTS_LYRIC_LINE_HEIGHT = 1.28
export const FEED_SHORTS_LYRIC_PAD_CQW = 9
export const FEED_SHORTS_LYRIC_VERTICAL_FRAC = 0.42
export const FEED_SHORTS_LYRIC_MIN_PX = 18
export const FEED_SHORTS_AUX_SCALE = 0.74
export const FEED_SHORTS_AUX_GAP_EM = 0.25

export type FeedShortsLyricDisplayRow = {
  text: string
  role: FeedShortsLyricRowRole
  continuation: boolean
  balancedWrap: boolean
}

/** Character count for tiering — primary source rows only (main lyric lines). */
export function countPrimaryLyricCharacters(lyric: string): number {
  const sources = parseFeedShortsLyricRows(lyric)
  return sources
    .filter((row) => row.role === 'primary' && row.text.trim() !== '')
    .reduce((sum, row) => sum + row.text.length, 0)
}

/** Tier font size in cqw from primary character count. */
export function feedShortsLyricSizeTierCqw(charCount: number): number {
  if (charCount <= 45) return 7.6
  if (charCount <= 90) return 6.6
  return 6.0
}

export function feedShortsLyricMainSizePx(containerWidthPx: number, charCount: number): number {
  const cqw = feedShortsLyricSizeTierCqw(charCount)
  const px = (cqw / 100) * Math.max(1, containerWidthPx)
  return Math.max(FEED_SHORTS_LYRIC_MIN_PX, px)
}

export function feedShortsLyricContentWidthPx(containerWidthPx: number): number {
  const pad = (FEED_SHORTS_LYRIC_PAD_CQW / 100) * containerWidthPx
  return Math.max(80, containerWidthPx - pad * 2)
}

function measureFont(fontSizePx: number): string {
  return `normal ${fontSizePx}px Lora, serif`
}

/**
 * Build display rows: preserve intentional `\n` splits from data; wrap only when a
 * single source line exceeds the content width.
 */
export function layoutFeedShortsLyricDisplayRows(
  lyric: string,
  containerWidthPx: number,
  measure: TextMeasureFn,
): {
  charCount: number
  mainSizePx: number
  mainSizeCqw: number
  rows: FeedShortsLyricDisplayRow[]
} {
  const sources = parseFeedShortsLyricRows(lyric)
  const charCount = countPrimaryLyricCharacters(lyric)
  const mainSizeCqw = feedShortsLyricSizeTierCqw(charCount)
  const mainSizePx = feedShortsLyricMainSizePx(containerWidthPx, charCount)
  const auxSizePx = Math.max(FEED_SHORTS_LYRIC_MIN_PX * FEED_SHORTS_AUX_SCALE, mainSizePx * FEED_SHORTS_AUX_SCALE)
  const contentWidth = feedShortsLyricContentWidthPx(containerWidthPx)
  const rows: FeedShortsLyricDisplayRow[] = []

  for (const source of sources) {
    if (source.text === '' && rows.length > 0) {
      rows.push({ text: '', role: 'primary', continuation: false, balancedWrap: false })
      continue
    }
    const sizePx = source.role === 'auxiliary' ? auxSizePx : mainSizePx
    const font = measureFont(sizePx)
    const trimmed = source.text.trim()
    if (!trimmed) {
      rows.push({ text: '', role: source.role, continuation: false, balancedWrap: false })
      continue
    }
    if (measure(trimmed, font) <= contentWidth) {
      rows.push({
        text: source.text,
        role: source.role,
        continuation: false,
        balancedWrap: false,
      })
      continue
    }
    const wrapped = wrapParagraphBalanced(trimmed, contentWidth, measure, font)
    wrapped.forEach((line, idx) => {
      rows.push({
        text: line,
        role: source.role,
        continuation: idx > 0,
        balancedWrap: true,
      })
    })
  }

  return { charCount, mainSizePx, mainSizeCqw, rows }
}

export function sourceRowCountFromLyric(lyric: string): FeedShortsLyricSourceRow[] {
  return parseFeedShortsLyricRows(lyric)
}