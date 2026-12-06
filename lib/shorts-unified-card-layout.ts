/**
 * Single Shorts (9:16) card layout for feed, Promote preview, and export.
 * All geometry derives from card width W and height H (cqw / height fractions).
 */
import { resolveExportPaintTheme } from './moment/stage-theme.ts'
import {
  adaptiveTextColorOnBackground,
  ADAPTIVE_TEXT_CREAM,
  ADAPTIVE_TEXT_GOLD,
  ADAPTIVE_TEXT_INK,
} from './ui/adaptive-text-color.ts'
import {
  CREDIT_PLATE_BORDER,
  CREDIT_PLATE_FILL,
} from './moment-export/layout/credit-plate.ts'
import { truncateToWidth } from './moment-export/layout/text-layout.ts'
import type {
  LayoutLyricBlock,
  LayoutLyricLine,
  LayoutMetaBlock,
  ResolvedStageCardLayout,
  StageCardLayoutInput,
  TextMeasureFn,
} from './moment-export/layout/types.ts'
import {
  LYRIC_PRESENTATION_FONT_FAMILY_LYRIC,
  LYRIC_PRESENTATION_LINE_HEIGHT,
  LYRIC_PRESENTATION_ROW_GAP_EM,
  LYRIC_PRESENTATION_SECONDARY_GAP_EM,
  LYRIC_PRESENTATION_SECONDARY_OPACITY,
  LYRIC_PRESENTATION_VERTICAL_FRAC,
  LYRIC_PRESENTATION_PLATE_ART_CQW,
  LYRIC_PRESENTATION_PLATE_ART_GAP_CQW,
  LYRIC_PRESENTATION_PLATE_PAD_CQW,
  LYRIC_PRESENTATION_PLATE_RADIUS_CQW,
  LYRIC_PRESENTATION_PLATE_VERTICAL_FRAC,
  LYRIC_PRESENTATION_PLATE_WIDTH_FRAC,
  LYRIC_PRESENTATION_META_ARTIST_CQW,
  LYRIC_PRESENTATION_META_ARTIST_MARGIN_CQW,
  LYRIC_PRESENTATION_META_ARTIST_LINE_HEIGHT,
  LYRIC_PRESENTATION_META_SONG_CQW,
  LYRIC_PRESENTATION_META_SONG_LINE_HEIGHT,
  LYRIC_PRESENTATION_CARD_RADIUS_CQW,
  layoutLyricPresentationDisplay,
  lyricPresentationBlockHeightPx,
  lyricPresentationContentWidthPx,
  lyricPresentationPadPx,
  type LyricPresentationVisualLine,
} from './lyric-presentation-standard.ts'

export function cqwToPx(cqw: number, cardWidthPx: number): number {
  return (cqw / 100) * Math.max(1, cardWidthPx)
}

function metaSongFont(size: number, geistFamily: string): string {
  return `500 ${size}px ${geistFamily}`
}

function metaArtistFont(size: number, geistFamily: string): string {
  return `400 ${size}px ${geistFamily}`
}

function semanticRowGapBefore(
  line: LyricPresentationVisualLine,
  prev: LyricPresentationVisualLine | undefined,
  mainSizePx: number,
): number {
  if (!prev || line.continuation) return 0
  if (line.role === 'secondary' && prev.role === 'primary') {
    return mainSizePx * LYRIC_PRESENTATION_SECONDARY_GAP_EM
  }
  if (line.role === 'primary' && prev.role === 'primary' && !prev.continuation) {
    return mainSizePx * LYRIC_PRESENTATION_ROW_GAP_EM
  }
  return 0
}

export function layoutShortsPresentationBlockHeightPx(
  lines: LyricPresentationVisualLine[],
  mainSizePx: number,
): number {
  if (!lines.length) return mainSizePx * LYRIC_PRESENTATION_LINE_HEIGHT
  let height = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    height += semanticRowGapBefore(line, lines[i - 1], mainSizePx)
    height += line.fontSizePx * LYRIC_PRESENTATION_LINE_HEIGHT
  }
  return height
}

export function resolveShortsUnifiedCardLayout(
  input: StageCardLayoutInput,
  measure: TextMeasureFn,
  geistFamily = 'system-ui, sans-serif',
): ResolvedStageCardLayout {
  const W = Math.max(1, input.outputWidthPx)
  const H = Math.max(1, Math.round(input.outputHeightPx ?? W * (16 / 9)))
  const theme = resolveExportPaintTheme(input.themeId, input.exportAtmosphereId)
  const geist = geistFamily

  const shortsPresentation = layoutLyricPresentationDisplay(input.lyric || '', W, measure)
  const lyricHeight = layoutShortsPresentationBlockHeightPx(
    shortsPresentation.lines,
    shortsPresentation.mainSizePx,
  )
  const centerY = H * LYRIC_PRESENTATION_VERTICAL_FRAC
  let lyricY = centerY - lyricHeight / 2

  const lyricLines: LayoutLyricLine[] = []
  let y = lyricY
  for (let i = 0; i < shortsPresentation.lines.length; i++) {
    const line = shortsPresentation.lines[i]
    y += semanticRowGapBefore(line, shortsPresentation.lines[i - 1], shortsPresentation.mainSizePx)
    lyricLines.push({
      text: line.text,
      y,
      continuation: line.continuation,
      role: line.role,
      fontSize: line.fontSizePx,
      fontStyle: line.fontStyle,
      opacity: line.role === 'secondary' ? LYRIC_PRESENTATION_SECONDARY_OPACITY : 1,
    })
    y += line.fontSizePx * LYRIC_PRESENTATION_LINE_HEIGHT
  }

  const lyricChoice = adaptiveTextColorOnBackground(theme.bg)
  const lyricColor =
    lyricChoice === 'ink'
      ? ADAPTIVE_TEXT_INK
      : lyricChoice === 'gold'
        ? ADAPTIVE_TEXT_GOLD
        : ADAPTIVE_TEXT_CREAM

  const shortsLyricWidth = lyricPresentationContentWidthPx(W)
  const shortsLyricX = lyricPresentationPadPx(W)

  const songTitle = (input.songTitle || '').trim()
  const artistName = (input.artistName || '').trim()
  const hasArtImage = !!(input.artworkUrl || '').trim()
  const hasCredit = hasArtImage || !!songTitle || !!artistName

  const artSize = cqwToPx(LYRIC_PRESENTATION_PLATE_ART_CQW, W)
  const artGap = cqwToPx(LYRIC_PRESENTATION_PLATE_ART_GAP_CQW, W)
  const platePad = cqwToPx(LYRIC_PRESENTATION_PLATE_PAD_CQW, W)
  const plateRadius = cqwToPx(LYRIC_PRESENTATION_PLATE_RADIUS_CQW, W)
  const songFS = cqwToPx(LYRIC_PRESENTATION_META_SONG_CQW, W)
  const artistFS = cqwToPx(LYRIC_PRESENTATION_META_ARTIST_CQW, W)
  const artistMargin = cqwToPx(LYRIC_PRESENTATION_META_ARTIST_MARGIN_CQW, W)

  let metaHeight = 0
  if (songTitle) metaHeight += songFS * LYRIC_PRESENTATION_META_SONG_LINE_HEIGHT
  if (artistName) {
    if (songTitle) metaHeight += artistMargin
    metaHeight += artistFS * LYRIC_PRESENTATION_META_ARTIST_LINE_HEIGHT
  }
  const innerRowH = Math.max(hasArtImage ? artSize : 0, metaHeight)
  const plateW = W * LYRIC_PRESENTATION_PLATE_WIDTH_FRAC
  const plateH = hasCredit ? innerRowH + platePad * 2 : 0
  const plateX = (W - plateW) / 2
  const plateY = H * LYRIC_PRESENTATION_PLATE_VERTICAL_FRAC - plateH / 2

  const artX = plateX + platePad
  const artY = plateY + platePad + Math.max(0, (innerRowH - artSize) / 2)
  const metaX = hasArtImage ? artX + artSize + artGap : plateX + platePad
  const metaY = plateY + platePad + Math.max(0, (innerRowH - metaHeight) / 2)
  const metaMaxW = Math.max(24, plateW - platePad * 2 - (hasArtImage ? artSize + artGap : 0))

  let meta: LayoutMetaBlock | null = null
  const creditPlate = hasCredit
    ? {
        x: plateX,
        y: plateY,
        width: plateW,
        height: plateH,
        radius: plateRadius,
        fill: CREDIT_PLATE_FILL,
        border: CREDIT_PLATE_BORDER,
      }
    : null

  if (hasCredit) {
    const songFont = metaSongFont(songFS, geist)
    const artistFont = metaArtistFont(artistFS, geist)
    let metaCursor = metaY
    const songTrunc = songTitle ? truncateToWidth(songTitle, metaMaxW, measure, songFont) : ''
    const songLine = songTitle
      ? {
          text: songTrunc,
          fullText: songTitle,
          style: {
            fontFamily: geist,
            fontStyle: 'normal' as const,
            fontWeight: 500,
            fontSize: songFS,
            lineHeight: LYRIC_PRESENTATION_META_SONG_LINE_HEIGHT,
            color: ADAPTIVE_TEXT_CREAM,
          },
          y: metaCursor,
          truncated: songTrunc !== songTitle,
        }
      : null
    if (songLine) metaCursor += songFS * LYRIC_PRESENTATION_META_SONG_LINE_HEIGHT

    let artistLine = null
    if (artistName) {
      if (songTitle) metaCursor += artistMargin
      const truncated = truncateToWidth(artistName, metaMaxW, measure, artistFont)
      artistLine = {
        text: truncated,
        fullText: artistName,
        style: {
          fontFamily: geist,
          fontStyle: 'normal' as const,
          fontWeight: 400,
          fontSize: artistFS,
          lineHeight: LYRIC_PRESENTATION_META_ARTIST_LINE_HEIGHT,
          color: ADAPTIVE_TEXT_GOLD,
        },
        y: metaCursor,
        truncated: truncated !== artistName,
      }
    }

    meta = { song: songLine, artist: artistLine, x: metaX, y: metaY, height: metaHeight }
  }

  const lyric: LayoutLyricBlock = {
    sourceText: input.lyric || '',
    displayLines: shortsPresentation.lines.map((l) => l.text),
    lines: lyricLines,
    stanzaGap: 0,
    align: 'center',
    style: {
      fontFamily: LYRIC_PRESENTATION_FONT_FAMILY_LYRIC,
      fontStyle: 'normal',
      fontWeight: 400,
      fontSize: shortsPresentation.mainSizePx,
      lineHeight: LYRIC_PRESENTATION_LINE_HEIGHT,
      color: lyricColor,
    },
    x: shortsLyricX,
    y: lyricY,
    maxWidth: shortsLyricWidth,
    height: lyricHeight,
  }

  const borderRadius = cqwToPx(LYRIC_PRESENTATION_CARD_RADIUS_CQW, W)

  return {
    format: 'shorts',
    outputWidth: W,
    outputHeight: H,
    scale: W / 400,
    borderRadius,
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
    contentWidth: W,
    background: {
      base: theme.bg,
      border: theme.border,
      highlightTopOpacity: theme.markVariant === 'on-light' ? 0.06 : 0.04,
      highlightHeightFraction: 0.28,
      onLight: theme.markVariant === 'on-light',
    },
    theme,
    lyric,
    meta,
    creditPlate,
    artwork: hasArtImage
      ? { x: artX, y: artY, width: artSize, height: artSize, placeholder: !hasArtImage }
      : null,
    mark: {
      container: { x: W - cqwToPx(8.5, W) - cqwToPx(8.5, W), y: cqwToPx(4, W), width: cqwToPx(8.5, W), height: cqwToPx(8.5, W) },
      symbolSize: cqwToPx(5.5, W),
      insetShadowColor:
        theme.markVariant === 'on-light' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)',
    },
    vibePill: null,
  }
}