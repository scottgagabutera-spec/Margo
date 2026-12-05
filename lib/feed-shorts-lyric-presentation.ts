import {
  presentLyricText,
  splitIntentionalParagraphs,
  wrapParagraphBalanced,
  type LyricVisualLine,
} from '@/lib/moment-export/layout/text-layout'
import type { TextMeasureFn } from '@/lib/moment-export/layout/types'
import {
  parseFeedShortsLyricRows,
  type FeedShortsLyricRowRole,
  type FeedShortsLyricSourceRow,
} from '@/lib/feed-shorts-lyric-parse'

export type { FeedShortsLyricRowRole, FeedShortsLyricSourceRow } from '@/lib/feed-shorts-lyric-parse'
export { isLikelyAuxiliaryScriptLine, parseFeedShortsLyricRows } from '@/lib/feed-shorts-lyric-parse'

/** Fixed lyric column width on every Short (scaled with card width). */
export const FEED_SHORTS_LYRIC_WIDTH_REF_PX = 288
export const FEED_SHORTS_LYRIC_WIDTH_FRAC = FEED_SHORTS_LYRIC_WIDTH_REF_PX / 360

export const FEED_SHORTS_LYRIC_TYPE = {
  maxFontSize: 32,
  minFontSize: 21,
  auxMaxFontSize: 22,
  auxMinFontSize: 15,
  lineHeight: 1.3,
  stanzaGapEm: 0.4,
  auxScale: 0.72,
  /** Shift block upward vs geometric center (fraction of frame height). */
  verticalBiasFraction: 0.055,
} as const

export type FeedShortsLyricVisualRow = LyricVisualLine & {
  role: FeedShortsLyricRowRole
  fontSize: number
}

export type FeedShortsLyricLayout = {
  widthPx: number
  heightPx: number
  rows: FeedShortsLyricVisualRow[]
}

function layoutSourceRow(
  text: string,
  role: FeedShortsLyricRowRole,
  maxWidth: number,
  measure: TextMeasureFn,
): { fontSize: number; lines: LyricVisualLine[] } {
  const isAux = role === 'auxiliary'
  const maxSize = isAux ? FEED_SHORTS_LYRIC_TYPE.auxMaxFontSize : FEED_SHORTS_LYRIC_TYPE.maxFontSize
  const minSize = isAux ? FEED_SHORTS_LYRIC_TYPE.auxMinFontSize : FEED_SHORTS_LYRIC_TYPE.minFontSize
  const pres = presentLyricText(text, maxWidth, measure, {
    fontStyle: 'normal',
    fontFamily: 'Lora, serif',
    maxFontSize: maxSize,
    minFontSize: minSize,
  })
  if (pres.lines.length <= 1) return pres
  const font = `normal ${pres.fontSize}px Lora, serif`
  const balanced: LyricVisualLine[] = []
  for (const para of splitIntentionalParagraphs(text)) {
    if (para.trim() === '') {
      balanced.push({ text: '', continuation: false })
      continue
    }
    const wrapped = wrapParagraphBalanced(para, maxWidth, measure, font)
    wrapped.forEach((row, idx) => {
      balanced.push({ text: row, continuation: idx > 0 })
    })
  }
  return { fontSize: pres.fontSize, lines: balanced }
}

function rowBlockHeight(
  lines: FeedShortsLyricVisualRow[],
): number {
  const linePx = (r: FeedShortsLyricVisualRow) => r.fontSize * FEED_SHORTS_LYRIC_TYPE.lineHeight
  const stanzaGap = FEED_SHORTS_LYRIC_TYPE.minFontSize * FEED_SHORTS_LYRIC_TYPE.stanzaGapEm
  let h = 0
  for (let i = 0; i < lines.length; i++) {
    h += linePx(lines[i])
    const next = lines[i + 1]
    if (next && !next.continuation && lines[i].text !== '' && next.text !== '') {
      h += stanzaGap
    }
  }
  return h
}

export function resolveFeedShortsLyricLayout(
  lyric: string,
  cardWidthPx: number,
  measure: TextMeasureFn,
): FeedShortsLyricLayout {
  const widthPx = Math.round(Math.max(160, Math.min(cardWidthPx * FEED_SHORTS_LYRIC_WIDTH_FRAC, cardWidthPx - 48)))
  const sources = parseFeedShortsLyricRows(lyric)
  const visual: FeedShortsLyricVisualRow[] = []
  for (const source of sources) {
    if (source.text === '' && visual.length > 0) {
      visual.push({
        text: '',
        continuation: false,
        role: 'primary',
        fontSize: FEED_SHORTS_LYRIC_TYPE.minFontSize,
      })
      continue
    }
    const laid = layoutSourceRow(source.text, source.role, widthPx, measure)
    laid.lines.forEach((line, idx) => {
      visual.push({
        ...line,
        role: source.role,
        fontSize: laid.fontSize,
        continuation: idx > 0 ? true : line.continuation,
      })
    })
  }
  return {
    widthPx,
    heightPx: rowBlockHeight(visual),
    rows: visual,
  }
}

export function feedShortsLyricTopPx(
  frameHeightPx: number,
  blockHeightPx: number,
): number {
  const center = frameHeightPx * (0.5 - FEED_SHORTS_LYRIC_TYPE.verticalBiasFraction)
  return Math.max(12, Math.round(center - blockHeightPx / 2))
}