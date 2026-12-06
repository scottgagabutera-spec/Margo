import {
  LYRIC_PRESENTATION_FONT_FAMILY_LYRIC,
  LYRIC_PRESENTATION_LINE_HEIGHT,
  LYRIC_PRESENTATION_ROW_GAP_EM,
  LYRIC_PRESENTATION_SECONDARY_GAP_EM,
  LYRIC_PRESENTATION_SECONDARY_SCALE,
  lyricPresentationContentWidthPx,
  lyricPresentationMainSizePx,
  lyricPresentationSizeTierCqw,
} from './lyric-presentation-constants.ts'
import {
  countPrimaryLyricCharacters,
  presentLyricMomentRows,
  type LyricMomentPresentRow,
  type LyricMomentRowRole,
} from './lyric-moment-presenter.ts'
import { wrapParagraphBalanced } from './moment-export/layout/text-layout.ts'
import type { TextMeasureFn } from './moment-export/layout/types.ts'

export * from './lyric-presentation-constants.ts'

export type LyricPresentationVisualLine = {
  text: string
  role: LyricMomentRowRole
  continuation: boolean
  fontSizePx: number
  fontStyle: 'normal' | 'italic'
}

function measureFont(fontSizePx: number, role: LyricMomentRowRole): string {
  const style = role === 'secondary' ? 'italic' : 'normal'
  return `${style} ${fontSizePx}px ${LYRIC_PRESENTATION_FONT_FAMILY_LYRIC}`
}

function wrapSemanticRowMaxTwo(
  text: string,
  maxWidth: number,
  measure: TextMeasureFn,
  font: string,
): string[] {
  const trimmed = text.trim()
  if (!trimmed) return ['']
  if (measure(trimmed, font) <= maxWidth) return [trimmed]

  const balanced = wrapParagraphBalanced(trimmed, maxWidth, measure, font)
  if (balanced.length <= 2) return balanced

  const second = balanced.slice(1).join(' ')
  if (measure(second, font) <= maxWidth) return [balanced[0], second]
  return balanced.slice(0, 2)
}

export function layoutLyricPresentationDisplay(
  rawOrSemantic: string | LyricMomentPresentRow[],
  frameWidthPx: number,
  measure: TextMeasureFn,
): {
  charCount: number
  mainSizeCqw: number
  mainSizePx: number
  contentWidthPx: number
  lines: LyricPresentationVisualLine[]
} {
  const semantic = typeof rawOrSemantic === 'string'
    ? presentLyricMomentRows(rawOrSemantic, 'feedShorts')
    : rawOrSemantic
  const charCount = countPrimaryLyricCharacters(semantic)
  const mainSizeCqw = lyricPresentationSizeTierCqw(charCount)
  const mainSizePx = lyricPresentationMainSizePx(mainSizeCqw, frameWidthPx)
  const contentWidth = lyricPresentationContentWidthPx(frameWidthPx)

  const lines: LyricPresentationVisualLine[] = []

  for (const row of semantic) {
    if (!row.text.trim() && row.role === 'primary') {
      lines.push({
        text: '',
        role: 'primary',
        continuation: false,
        fontSizePx: mainSizePx,
        fontStyle: 'normal',
      })
      continue
    }

    const role = row.role
    const fontSizePx =
      role === 'secondary'
        ? mainSizePx * LYRIC_PRESENTATION_SECONDARY_SCALE
        : mainSizePx
    const font = measureFont(fontSizePx, role)
    const allowWrap = role === 'secondary' || measure(row.text.trim(), font) > contentWidth
    const visual = allowWrap
      ? wrapSemanticRowMaxTwo(row.text, contentWidth, measure, font)
      : [row.text.trim()]

    visual.forEach((text, idx) => {
      lines.push({
        text,
        role,
        continuation: idx > 0,
        fontSizePx,
        fontStyle: role === 'secondary' ? 'italic' : 'normal',
      })
    })
  }

  return {
    charCount,
    mainSizeCqw,
    mainSizePx,
    contentWidthPx: contentWidth,
    lines,
  }
}

export function lyricPresentationBlockHeightPx(
  lines: LyricPresentationVisualLine[],
  mainSizePx: number,
): number {
  if (!lines.length) return mainSizePx * LYRIC_PRESENTATION_LINE_HEIGHT
  let height = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const prev = lines[i - 1]
    if (i > 0 && line.continuation) {
      /* wrap continuation — no row gap */
    } else if (
      i > 0
      && line.role === 'secondary'
      && prev?.role === 'primary'
    ) {
      height += mainSizePx * LYRIC_PRESENTATION_SECONDARY_GAP_EM
    } else if (
      i > 0
      && line.role === 'primary'
      && prev
      && prev.role === 'primary'
      && !prev.continuation
    ) {
      height += mainSizePx * LYRIC_PRESENTATION_ROW_GAP_EM
    }
    height += line.fontSizePx * LYRIC_PRESENTATION_LINE_HEIGHT
  }
  return height
}