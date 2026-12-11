import { parseAtmosphere } from '@/lib/atmosphere'
import { drawExportAtmosphere } from '@/lib/moment-export/draw-export-atmosphere'
import type { MomentTimeline } from '@/lib/moment-export/timeline/types'
import { wordRevealProgress } from '@/lib/moment-export/timeline/build-moment-timeline'
import { clamp01, easeOutCubic, windowProgress } from '@/lib/moment-export/timeline/interpolate'
import type {
  LayoutLyricBlock,
  LayoutLyricLine,
  ResolvedStageCardLayout,
} from '@/lib/moment-export/layout/types'
import type { StageCardTheme } from '@/lib/moment/stage-theme'

const MARGO_GOLD = '#E8C547'
const MARGO_INK = '#0B0B0D'

export interface MomentFrameAssets {
  artworkImage: HTMLImageElement | null
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function drawMargoSymbol(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  variant: 'on-dark' | 'on-light',
) {
  const circleColor = variant === 'on-light' ? MARGO_INK : MARGO_GOLD
  const markColor = variant === 'on-light' ? MARGO_GOLD : MARGO_INK
  const r = size / 2
  const cx = x + r
  const cy = y + r
  const sc = size / 80

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = circleColor
  ctx.fill()
  ctx.strokeStyle = markColor
  ctx.lineWidth = 5 * sc
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(cx + (17 - 40) * sc, cy + (57 - 40) * sc)
  ctx.lineTo(cx + (17 - 40) * sc, cy + (27 - 40) * sc)
  ctx.lineTo(cx + (29 - 40) * sc, cy + (45 - 40) * sc)
  ctx.lineTo(cx + (40 - 40) * sc, cy + (26 - 40) * sc)
  ctx.lineTo(cx + (51 - 40) * sc, cy + (45 - 40) * sc)
  ctx.lineTo(cx + (63 - 40) * sc, cy + (27 - 40) * sc)
  ctx.lineTo(cx + (63 - 40) * sc, cy + (57 - 40) * sc)
  ctx.stroke()
  ctx.fillStyle = markColor
  ctx.globalAlpha = 0.55
  const dw = 10 * sc
  const dh = 3.5 * sc
  ctx.beginPath()
  ctx.roundRect(cx - dw / 2, cy + (60 - 40) * sc - dh / 2, dw, dh, 1.75 * sc)
  ctx.fill()
  ctx.restore()
}

function drawMarkBadge(
  ctx: CanvasRenderingContext2D,
  layout: ResolvedStageCardLayout,
  theme: StageCardTheme,
  alpha: number,
) {
  const { container, symbolSize, insetShadowColor } = layout.mark
  const cx = container.x + container.width / 2
  const cy = container.y + container.height / 2
  const r = container.width / 2

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = theme.badgeFill
  ctx.fill()
  ctx.strokeStyle = theme.badgeStroke
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = insetShadowColor
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  const symbolX = container.x + (container.width - symbolSize) / 2
  const symbolY = container.y + (container.height - symbolSize) / 2
  drawMargoSymbol(ctx, symbolX, symbolY, symbolSize, theme.markVariant)
  ctx.restore()
}

function drawVibePill(
  ctx: CanvasRenderingContext2D,
  layout: ResolvedStageCardLayout,
  theme: StageCardTheme,
  alpha: number,
) {
  const pill = layout.vibePill
  if (!pill || alpha <= 0) return

  const { x, y, width, height } = pill.rect
  const r = height / 2
  const tagFill = theme.markVariant === 'on-light' ? 'rgba(7,6,10,0.08)' : 'rgba(255,255,255,0.1)'
  const tagStroke = theme.markVariant === 'on-light' ? 'rgba(7,6,10,0.18)' : 'rgba(255,255,255,0.2)'

  ctx.save()
  ctx.globalAlpha = alpha
  drawRoundedRectPath(ctx, x, y, width, height, r)
  ctx.fillStyle = tagFill
  ctx.fill()
  ctx.strokeStyle = tagStroke
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.fillStyle = theme.ink
  ctx.font = `${pill.fontWeight} ${pill.fontSize}px ${pill.fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(pill.label, x + width / 2, y + height / 2 + 0.5)
  ctx.restore()
}

function computeWordPositions(
  ctx: CanvasRenderingContext2D,
  lyric: LayoutLyricBlock,
  words: MomentTimeline['words'],
): Array<{ x: number; y: number; timing: MomentTimeline['words'][number] }> {
  const positions: Array<{ x: number; y: number; timing: MomentTimeline['words'][number] }> = []
  let wordIdx = 0
  const lyricRows: LayoutLyricLine[] = lyric.lines.length > 0
    ? lyric.lines
    : lyric.displayLines.map((text, i) => ({
        text,
        y: lyric.y + i * lyric.style.fontSize * lyric.style.lineHeight,
        continuation: false,
      }))

  for (const line of lyricRows) {
    if (line.text === '') continue
    const fontSize = line.fontSize ?? lyric.style.fontSize
    const fontStyle = line.fontStyle ?? lyric.style.fontStyle
    const font = `${fontStyle} ${fontSize}px ${lyric.style.fontFamily}`
    ctx.font = font
    const baseline = line.y + fontSize * 0.92
    const lineWidth = ctx.measureText(line.text).width
    let x = lyric.align === 'center'
      ? lyric.x + (lyric.maxWidth - lineWidth) / 2
      : lyric.x
    for (const token of line.text.split(/\s+/).filter(Boolean)) {
      if (wordIdx >= words.length) return positions
      positions.push({ x, y: baseline, timing: words[wordIdx] })
      x += ctx.measureText(token + ' ').width
      wordIdx++
    }
  }

  return positions
}

function globalAlphaAt(timeSec: number, timeline: MomentTimeline): number {
  return easeOutCubic(clamp01(timeSec / timeline.bgFadeEndSec))
}

/**
 * Deterministic animated frame — same geometry as PNG stage card export.
 */
export interface RenderMomentFrameOptions {
  /** When set, atmosphere loops on this clock while lyric/meta use timeSec. */
  atmosphereTimeSec?: number
  /** Omit Margo mark badge (TikTok promote export). */
  hideMark?: boolean
}

export function renderMomentFrame(
  ctx: CanvasRenderingContext2D,
  layout: ResolvedStageCardLayout,
  timeline: MomentTimeline,
  assets: MomentFrameAssets,
  timeSec: number,
  exportAtmosphereId?: string | null,
  frameOptions?: RenderMomentFrameOptions,
): void {
  const atmosphereTimeSec = frameOptions?.atmosphereTimeSec ?? timeSec
  const W = layout.outputWidth
  const H = layout.outputHeight
  const theme = layout.theme
  const alpha = globalAlphaAt(timeSec, timeline)
  const light = layout.background.onLight

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = layout.background.base
  ctx.fillRect(0, 0, W, H)
  const highlight = ctx.createLinearGradient(0, 0, 0, H * layout.background.highlightHeightFraction)
  highlight.addColorStop(0, `rgba(255,255,255,${layout.background.highlightTopOpacity})`)
  highlight.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = highlight
  ctx.fillRect(0, 0, W, H)
  drawExportAtmosphere(
    ctx,
    W,
    H,
    parseAtmosphere(exportAtmosphereId ?? null),
    atmosphereTimeSec,
    layout.borderRadius,
    alpha,
  )
  ctx.restore()

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = layout.background.border
  ctx.lineWidth = 1
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1)
  ctx.restore()

  if (!frameOptions?.hideMark) {
    drawMarkBadge(ctx, layout, theme, alpha)
  }

  const lyric = layout.lyric
  ctx.font = `${lyric.style.fontStyle} ${lyric.style.fontSize}px ${lyric.style.fontFamily}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  const wordPositions = computeWordPositions(ctx, lyric, timeline.words)
  for (const { x, y, timing } of wordPositions) {
    const p = wordRevealProgress(timeSec, timing)
    if (p <= 0) continue

    const word = timing.word
    const space = ' '
    const lift = (1 - p) * 10
    const emphasisScale = timing.emphasis ? 1 + p * 0.02 : 1

    ctx.save()
    ctx.globalAlpha = alpha * p
    ctx.fillStyle = timing.emphasis && theme.markVariant === 'on-dark'
      ? MARGO_GOLD
      : lyric.style.color
    if (emphasisScale !== 1) {
      ctx.translate(x, y - lift)
      ctx.scale(emphasisScale, emphasisScale)
      ctx.fillText(word + space, 0, 0)
    } else {
      ctx.fillText(word + space, x, y - lift)
    }
    ctx.restore()
  }

  const metaP = windowProgress(timeSec, timeline.metaRevealStartSec, timeline.metaRevealDurationSec)
  if (layout.meta && metaP > 0) {
    ctx.save()
    ctx.globalAlpha = alpha * metaP
    const lift = (1 - metaP) * 6
    if (layout.meta.song) {
      const s = layout.meta.song
      ctx.font = `${s.style.fontWeight} ${s.style.fontSize}px ${s.style.fontFamily}`
      ctx.fillStyle = s.style.color
      ctx.fillText(s.fullText && s.truncated ? s.fullText : s.text, layout.meta.x, s.y + s.style.fontSize - lift)
    }
    if (layout.meta.artist) {
      const a = layout.meta.artist
      ctx.font = `${a.style.fontWeight} ${a.style.fontSize}px ${a.style.fontFamily}`
      ctx.fillStyle = a.style.color
      ctx.fillText(a.fullText && a.truncated ? a.fullText : a.text, layout.meta.x, a.y + a.style.fontSize - lift)
    }
    ctx.restore()
  }

  if (layout.artwork) {
    const art = layout.artwork
    const artP = windowProgress(
      timeSec,
      timeline.metaRevealStartSec + timeline.metaRevealDurationSec * 0.35,
      timeline.metaRevealDurationSec,
    )
    if (artP > 0) {
      const radius = art.width * (8 / 48)
      ctx.save()
      ctx.globalAlpha = alpha * artP
      ctx.beginPath()
      ctx.roundRect(art.x, art.y - (1 - artP) * 5, art.width, art.height, radius)
      ctx.clip()
      if (assets.artworkImage) {
        ctx.drawImage(assets.artworkImage, art.x, art.y - (1 - artP) * 5, art.width, art.height)
      } else {
        ctx.fillStyle = light ? 'rgba(7,6,10,0.1)' : 'rgba(255,255,255,0.08)'
        ctx.fill()
      }
      ctx.restore()
    }
  }

  const vibeP = windowProgress(timeSec, timeline.vibeRevealStartSec, timeline.vibeRevealDurationSec)
  drawVibePill(ctx, layout, theme, alpha * vibeP)
}
