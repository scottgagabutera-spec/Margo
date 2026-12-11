'use client'

import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { LYRIC_FONT, UI_FONT } from '@/lib/fonts'
import {
  buildCanvasTextMeasure,
  resolveStageCardLayout,
  STAGE_CARD_REF_WIDTH,
  type ResolvedStageCardLayout,
  type StageCardLayoutInput,
} from '@/lib/moment-export/layout'

export interface UseStageCardLayoutArgs {
  lyric: string
  songTitle: string
  artistName: string
  artworkUrl?: string | null
  vibeLabel?: string | null
  themeId?: string | null
  /** When false, omit export-style vibe pill from layout height */
  includeVibePill?: boolean
  format?: StageCardLayoutInput['format']
  layoutVariant?: StageCardLayoutInput['layoutVariant']
  exportAtmosphereId?: StageCardLayoutInput['exportAtmosphereId']
  outputHeightPx?: number
  shapeId?: 'square' | 'vertical' | 'wide'
  lyricReadabilityScale?: number
}

function defaultWidth(): number {
  if (typeof window === 'undefined') return STAGE_CARD_REF_WIDTH
  return Math.min(400, Math.max(280, window.innerWidth - 48))
}

/**
 * Measure card width and resolve shared Stage layout for React preview.
 * Uses the same resolver as Canvas export at the measured width.
 */
export function useStageCardLayout(
  args: UseStageCardLayoutArgs,
  containerWidth: number | null,
): ResolvedStageCardLayout | null {
  const [layout, setLayout] = useState<ResolvedStageCardLayout | null>(null)

  const width = containerWidth && containerWidth > 0 ? containerWidth : defaultWidth()

  const layoutVariant = args.layoutVariant ?? 'feed'
  const outputHeightPx = args.outputHeightPx ?? (
    layoutVariant === 'square'
      ? width
      : layoutVariant === 'shorts'
        ? Math.round(width * (16 / 9))
        : layoutVariant === 'wide'
          ? Math.round(width * (9 / 16))
          : undefined
  )

  const input = useMemo<StageCardLayoutInput>(() => ({
    lyric: args.lyric,
    songTitle: args.songTitle,
    artistName: args.artistName,
    artworkUrl: args.artworkUrl,
    vibeLabel: args.vibeLabel,
    themeId: args.themeId,
    outputWidthPx: width,
    outputHeightPx,
    includeVibePill: args.includeVibePill,
    format: args.format,
    layoutVariant: args.layoutVariant,
    exportAtmosphereId: args.exportAtmosphereId,
    lyricReadabilityScale: args.lyricReadabilityScale,
  }), [
    args.lyric,
    args.songTitle,
    args.artistName,
    args.artworkUrl,
    args.vibeLabel,
    args.themeId,
    args.includeVibePill,
    args.format,
    args.layoutVariant,
    args.exportAtmosphereId,
    args.lyricReadabilityScale,
    outputHeightPx,
    width,
  ])

  const resolve = useCallback(() => {
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const geist = UI_FONT.replace(/"/g, '')
    const measure = buildCanvasTextMeasure(ctx)
    return resolveStageCardLayout(input, measure, geist)
  }, [input])

  useLayoutEffect(() => {
    setLayout(resolve())
  }, [resolve])

  return layout
}

/** React inline styles derived from resolved layout (preview at measured width). */
export function stageCardLyricStyle(layout: ResolvedStageCardLayout): React.CSSProperties {
  return {
    fontFamily: LYRIC_FONT,
    fontStyle: layout.lyric.style.fontStyle,
    fontSize: layout.lyric.style.fontSize,
    color: layout.lyric.style.color,
    lineHeight: layout.lyric.style.lineHeight,
    margin: 0,
    textAlign: layout.lyric.align === 'center' ? 'center' : 'left',
    whiteSpace: 'pre',
    overflowWrap: 'normal',
    wordBreak: 'keep-all',
  }
}

/** Extra space above a stanza line — 0 for the first row and wrap continuations. */
export function lyricLineOffset(layout: ResolvedStageCardLayout, index: number): number {
  const lines = layout.lyric.lines
  if (index <= 0 || !lines[index] || !lines[index - 1]) return 0
  const box = layout.lyric.style.fontSize * layout.lyric.style.lineHeight
  return Math.max(0, lines[index].y - lines[index - 1].y - box)
}

export function stageCardMarkStyle(layout: ResolvedStageCardLayout): React.CSSProperties {
  const { container, insetShadowColor } = layout.mark
  const theme = layout.theme
  return {
    position: 'absolute',
    top: container.y,
    right: layout.outputWidth - container.x - container.width,
    width: container.width,
    height: container.height,
    borderRadius: '50%',
    background: theme.badgeFill,
    border: `1px solid ${theme.badgeStroke}`,
    boxShadow: `0 1px 0 ${insetShadowColor} inset`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  }
}

export function lyricDisplayText(layout: ResolvedStageCardLayout): string {
  const rows = layout.lyric.lines.length > 0
    ? layout.lyric.lines.map((line) => line.text)
    : layout.lyric.displayLines
  return rows.join('\n')
}
