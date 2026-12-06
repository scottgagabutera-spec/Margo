/** Fraction of frame width W — same as `cqw` in feed Shorts (`1cqw` = 1% of W). */
export const LYRIC_PRESENTATION_LINE_HEIGHT = 1.28
export const LYRIC_PRESENTATION_PAD_FRAC = 0.07
export const LYRIC_PRESENTATION_VERTICAL_FRAC = 0.42
export const LYRIC_PRESENTATION_SECONDARY_SCALE = 0.74
export const LYRIC_PRESENTATION_SECONDARY_GAP_EM = 0.25
export const LYRIC_PRESENTATION_SECONDARY_OPACITY = 0.74
export const LYRIC_PRESENTATION_MAX_SEMANTIC_ROWS = 6

export const LYRIC_PRESENTATION_SIZE_CQW_TIER_A = 7.6
export const LYRIC_PRESENTATION_SIZE_CQW_TIER_B = 6.6
export const LYRIC_PRESENTATION_SIZE_CQW_TIER_C = 6.0

export const LYRIC_PRESENTATION_CHAR_TIER_A = 45
export const LYRIC_PRESENTATION_CHAR_TIER_B = 90

export const LYRIC_PRESENTATION_FONT_FAMILY_LYRIC = 'Lora, serif'
export const LYRIC_PRESENTATION_FONT_FAMILY_META = 'var(--font-geist-sans), system-ui, sans-serif'

export const LYRIC_PRESENTATION_SIZE_STEPS_CQW = [
  LYRIC_PRESENTATION_SIZE_CQW_TIER_A,
  LYRIC_PRESENTATION_SIZE_CQW_TIER_B,
  LYRIC_PRESENTATION_SIZE_CQW_TIER_C,
] as const

export function lyricPresentationSizeTierCqw(charCount: number): number {
  if (charCount <= LYRIC_PRESENTATION_CHAR_TIER_A) return LYRIC_PRESENTATION_SIZE_CQW_TIER_A
  if (charCount <= LYRIC_PRESENTATION_CHAR_TIER_B) return LYRIC_PRESENTATION_SIZE_CQW_TIER_B
  return LYRIC_PRESENTATION_SIZE_CQW_TIER_C
}

export function lyricPresentationMainSizePx(mainSizeCqw: number, frameWidthPx: number): number {
  const w = Math.max(1, frameWidthPx)
  return (mainSizeCqw / 100) * w
}

export function lyricPresentationContentWidthPx(frameWidthPx: number): number {
  const w = Math.max(1, frameWidthPx)
  const pad = LYRIC_PRESENTATION_PAD_FRAC * w
  return Math.max(80, w - pad * 2)
}

export function lyricPresentationPadPx(frameWidthPx: number): number {
  return LYRIC_PRESENTATION_PAD_FRAC * Math.max(1, frameWidthPx)
}