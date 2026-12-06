import {
  layoutLyricPresentationDisplay,
  type LyricPresentationVisualLine,
} from './lyric-presentation-standard.ts'
import type { LyricMomentRowRole } from './lyric-moment-presenter.ts'
import type { TextMeasureFn } from './moment-export/layout/types.ts'

export type FeedShortsLyricDisplayRow = {
  text: string
  role: LyricMomentRowRole
  continuation: boolean
  fontSizePx: number
  fontStyle: 'normal' | 'italic'
}

export function layoutFeedShortsLyric(
  lyric: string,
  containerWidthPx: number,
  measure: TextMeasureFn,
): {
  charCount: number
  mainSizeCqw: number
  rows: FeedShortsLyricDisplayRow[]
} {
  const laid = layoutLyricPresentationDisplay(lyric, containerWidthPx, measure)
  return {
    charCount: laid.charCount,
    mainSizeCqw: laid.mainSizeCqw,
    rows: laid.lines.map(toFeedRow),
  }
}

function toFeedRow(line: LyricPresentationVisualLine): FeedShortsLyricDisplayRow {
  return {
    text: line.text,
    role: line.role,
    continuation: line.continuation,
    fontSizePx: line.fontSizePx,
    fontStyle: line.fontStyle,
  }
}