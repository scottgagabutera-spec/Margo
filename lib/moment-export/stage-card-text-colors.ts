import {
  ADAPTIVE_TEXT_CREAM,
  ADAPTIVE_TEXT_GOLD,
  ADAPTIVE_TEXT_INK,
  contrastRatio,
  parseHexColor,
  relativeLuminance,
} from '../ui/adaptive-text-color.ts'

const MIN_BODY = 4.5
const MIN_LYRIC = 3

const CREDIT_PLATE_DARK = '#16131C'
const CREDIT_PLATE_LIGHT = '#F4F1ED'
const CREDIT_BORDER_DARK = 'rgba(255, 255, 255, 0.14)'
const CREDIT_BORDER_LIGHT = 'rgba(7, 6, 10, 0.12)'

export type StageCardResolvedTextColors = {
  lyric: string
  songTitle: string
  artist: string
  creditPlateFill: string
  creditPlateBorder: string
}

function pickBestContrast(
  bg: string,
  candidates: string[],
  minRatio: number,
): string {
  let best: { hex: string; ratio: number } | null = null
  for (const hex of candidates) {
    const ratio = contrastRatio(hex, bg)
    if (ratio < minRatio) continue
    if (!best || ratio > best.ratio) best = { hex, ratio }
  }
  if (best) return best.hex
  const lum = relativeLuminance(parseHexColor(bg) || { r: 0, g: 0, b: 0 })
  return lum > 0.5 ? ADAPTIVE_TEXT_INK : ADAPTIVE_TEXT_CREAM
}

function artistColorFromTitle(titleColor: string, plateFill: string): string {
  const plateLight = relativeLuminance(parseHexColor(plateFill) || { r: 0, g: 0, b: 0 }) > 0.55
  if (plateLight) return titleColor
  const goldOk = contrastRatio(ADAPTIVE_TEXT_GOLD, plateFill) >= MIN_BODY
  if (goldOk && titleColor !== ADAPTIVE_TEXT_GOLD) return ADAPTIVE_TEXT_GOLD
  return titleColor
}

/**
 * Readable text on stage social export cards (preview + canvas).
 * Solid plate behind song and artist; no opacity-muted accents.
 */
export function resolveStageCardTextColors(
  cardBackgroundHex: string,
  options?: { onLightCard?: boolean },
): StageCardResolvedTextColors {
  const bg = cardBackgroundHex.trim()
  const lyric = pickBestContrast(
    bg,
    [ADAPTIVE_TEXT_CREAM, ADAPTIVE_TEXT_INK, ADAPTIVE_TEXT_GOLD],
    MIN_LYRIC,
  )

  const cardLight = options?.onLightCard === true
    || (options?.onLightCard !== false
      && relativeLuminance(parseHexColor(bg) || { r: 128, g: 128, b: 128 }) > 0.55)
  const creditPlateFill = cardLight ? CREDIT_PLATE_LIGHT : CREDIT_PLATE_DARK
  const creditPlateBorder = cardLight ? CREDIT_BORDER_LIGHT : CREDIT_BORDER_DARK

  const titleCandidates = cardLight
    ? [ADAPTIVE_TEXT_INK, '#2A1218', '#142218']
    : [ADAPTIVE_TEXT_CREAM, ADAPTIVE_TEXT_INK]
  const songTitle = pickBestContrast(creditPlateFill, titleCandidates, MIN_BODY)
  const artist = artistColorFromTitle(songTitle, creditPlateFill)

  return {
    lyric,
    songTitle,
    artist,
    creditPlateFill,
    creditPlateBorder,
  }
}

export { MIN_BODY as STAGE_CARD_TEXT_MIN_BODY_CONTRAST, MIN_LYRIC as STAGE_CARD_TEXT_MIN_LYRIC_CONTRAST }