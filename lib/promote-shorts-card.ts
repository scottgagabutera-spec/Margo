/**
 * Single source of truth for Studio Promote Shorts (9:16) — matches main before #445.
 * Feed Shorts and MP4 export must use these resolvers and constants only.
 */
import { STAGE_SHORTS_LAYOUT_REF, STAGE_CARD_LAYOUT_REF } from './moment-export/layout/constants.ts'
import { resolveSocialExportLayout } from './moment-export/layout/social-export-layout.ts'
import type { ResolvedStageCardLayout, StageCardLayoutInput, TextMeasureFn } from './moment-export/layout/types.ts'

import { STAGE_VERTICAL_LYRIC_READABILITY_SCALE } from './moment-export/stage-export-visual-spec.ts'

/** @deprecated Use layout lyricReadabilityScale; kept for feed Shorts until migrated. */
export const PROMOTE_SHORTS_LYRIC_PREVIEW_SCALE = STAGE_VERTICAL_LYRIC_READABILITY_SCALE

export { STAGE_SHORTS_LAYOUT_REF, STAGE_CARD_LAYOUT_REF }

export function resolvePromoteShortsCardLayout(
  input: StageCardLayoutInput,
  measure: TextMeasureFn,
  geistFamily = 'system-ui, sans-serif',
): ResolvedStageCardLayout {
  return resolveSocialExportLayout(
    { ...input, layoutVariant: 'shorts', format: 'shorts' },
    measure,
    geistFamily,
  )
}

/** Scale resolved layout lyric sizes for React preview (Promote + feed Short). */
export function scaledShortsPreviewLyricFontPx(layout: ResolvedStageCardLayout, scale: number): number {
  return layout.lyric.style.fontSize * (scale > 0 ? scale : 1)
}

export function scaledShortsPreviewLineOffset(
  layout: ResolvedStageCardLayout,
  lineIndex: number,
  scale: number,
): number {
  if (scale === 1) return lyricLineOffsetFromLayout(layout, lineIndex)
  return lyricLineOffsetFromLayout(layout, lineIndex) * scale
}

function lyricLineOffsetFromLayout(layout: ResolvedStageCardLayout, index: number): number {
  const lines = layout.lyric.lines
  if (index <= 0 || !lines[index] || !lines[index - 1]) return 0
  const box = layout.lyric.style.fontSize * layout.lyric.style.lineHeight
  return Math.max(0, lines[index].y - lines[index - 1].y - box)
}