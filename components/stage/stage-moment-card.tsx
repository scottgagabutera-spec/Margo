'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { ComposeLyricCard } from '@/components/compose-lyric-card'
import { MomentComposeVibePicker } from '@/components/moment-compose-vibe-picker'
import { MargoSymbol } from '@/components/margo-symbol'
import { PlayPauseIcon } from '@/components/play-pause-icon'
import { ShareIcon } from '@/components/icons'
import { LYRIC_FONT, UI_FONT } from '@/lib/fonts'
import {
  lyricDisplayText,
  lyricLineOffset,
  stageCardLyricStyle,
  stageCardMarkStyle,
  useStageCardLayout,
} from '@/hooks/useStageCardLayout'
import { AtmospherePreviewRoom } from '@/components/atmosphere-layer'
import { isLivingAtmosphere, type AtmosphereId } from '@/lib/atmosphere'
import { resolveExportPaintTheme, type StageCardTheme, type StageCardThemeId } from '@/lib/moment/stage-theme'
import type { MomentShapeId } from '@/lib/moment/types'
import { shouldShowExportArtist, sentenceCaseLabel } from '@/lib/moment-export/export-copy'
import { StageSocialCardLayers } from '@/components/stage/stage-social-card-layers'
import { pickShortsBodyInk } from '@/lib/shorts-chrome-tokens'
import { FeedShortsLyric } from '@/components/feed-shorts-lyric'

interface StageMomentCardProps {
  lyric: string
  songTitle: string
  artistName: string
  artwork?: string | null
  vibeLabel?: string | null
  /** AI-suggested vibe — shows a dot on that option in the picker */
  suggestedVibeLabel?: string | null
  vibeOptions?: string[]
  onVibeSelect?: (label: string) => void
  cardThemeId?: StageCardThemeId
  /**
   * Atmosphere overlay on the card.
   * Platform preview: pass the song's assigned atmosphere.
   * Export preview: pass the user's export effect choice.
   */
  atmosphereId?: AtmosphereId
  /** Export size — Shorts uses a native 9:16 layout instead of a feed card on a stage. */
  shapeId?: MomentShapeId
  canPlay: boolean
  playing?: boolean
  buffering?: boolean
  onPlay?: () => void
  /** When set, replaces the play icon (e.g. Shorts signed-out "Sign up"). */
  playControlLabel?: string | null
  listenUrl?: string | null
  /** When true, Vibe chrome is rendered by the parent (never inside a 9:16 clip). */
  hideVibeChrome?: boolean
  /** Feed Shorts desktop: lyric-only inside the frame; credits live in the overlay. */
  hideShortsCreditRow?: boolean
  /** Feed Shorts: no Margo mark (export card without logo). */
  hideShortsMark?: boolean
  /** Feed Shorts: paint + layout use atmosphere from first frame (not gated on effectOwnsFill). */
  shortsFeedStableLook?: boolean
  /** Feed Shorts: lyric enter motion when slide settles. */
  shortsLyricAnimate?: boolean
  /**
   * Export customize: a living Effect replaces Color (platform room).
   * Off for compose/platform preview, where Color is not a user control.
   */
  effectOwnsFill?: boolean
  /** Calm composer: blurred cover wash (Artwork effect). */
  artworkBackdrop?: boolean
  /** Optional source caption on social strip (e.g. From Apple Music). */
  sourceCaption?: string | null
  style?: CSSProperties
  /** Story viewer: quiet Margo brand watermark in the mark corner (no poster attribution on-card). */
  brandWatermark?: boolean
  /** Calm composer: vibe chip on credit strip (tap opens vibe popover). */
  previewVibeChip?: boolean
  onVibeChipClick?: () => void
  /** Promote queue preview — bump measured lyric size (weak eyesight). */
  lyricPreviewScale?: number
}

const playControlStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '28px',
  borderRadius: '50%',
  flexShrink: 0,
}

function footerLabelStyle(inkMuted: string): CSSProperties {
  return {
    fontFamily: UI_FONT,
    fontSize: '0.56rem',
    fontWeight: 600,
    letterSpacing: '0.5px',
    textTransform: 'uppercase',
    color: inkMuted,
    lineHeight: 1,
    flexShrink: 0,
  }
}

function footerChipStyle(theme: StageCardTheme): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '22px',
    maxWidth: '100%',
    padding: '0 10px',
    borderRadius: '50px',
    border: `1px solid ${theme.markVariant === 'on-light' ? 'rgba(7,6,10,0.18)' : 'rgba(255,255,255,0.2)'}`,
    background: theme.markVariant === 'on-light' ? 'rgba(7,6,10,0.08)' : 'rgba(255,255,255,0.1)',
    fontFamily: UI_FONT,
    fontSize: '0.56rem',
    fontWeight: 700,
    letterSpacing: '0.4px',
    textTransform: 'uppercase',
    color: theme.ink,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    flexShrink: 1,
    minWidth: 0,
  }
}

/**
 * Gold Moment for The Stage — lyric-dominant, not a Feed post.
 * Export customization (Color / Effect / Size) lives in MomentExportCustomizeBar.
 */
export function StageMomentCard({
  lyric,
  songTitle,
  artistName,
  artwork,
  vibeLabel,
  suggestedVibeLabel,
  vibeOptions = [],
  onVibeSelect,
  cardThemeId = 'gold',
  atmosphereId = 'still',
  shapeId = 'square',
  canPlay,
  playing = false,
  buffering = false,
  onPlay,
  playControlLabel,
  listenUrl,
  hideVibeChrome = false,
  hideShortsCreditRow = false,
  hideShortsMark = false,
  shortsFeedStableLook = false,
  shortsLyricAnimate = false,
  effectOwnsFill = false,
  artworkBackdrop = false,
  sourceCaption = null,
  style,
  brandWatermark = false,
  previewVibeChip = false,
  onVibeChipClick,
  lyricPreviewScale = 1,
}: StageMomentCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [cardWidth, setCardWidth] = useState<number | null>(null)
  const isShorts = shapeId === 'vertical'
  const effectiveShape = shapeId === 'wide' ? 'square' : shapeId
  const isSquare = effectiveShape === 'square'
  const socialExport = isShorts || isSquare
  const displaySong = sentenceCaseLabel(songTitle)
  const displayArtist = shouldShowExportArtist(artistName) ? sentenceCaseLabel(artistName) : ''
  const stableShortsPaint = isShorts && shortsFeedStableLook
  const paintAtmosphere =
    effectOwnsFill || stableShortsPaint ? atmosphereId : 'still'
  const theme = resolveExportPaintTheme(cardThemeId, paintAtmosphere)
  const canPickVibe = vibeOptions.length > 0 && !!onVibeSelect
  const markVariant = theme.markVariant === 'on-light' ? 'ink' : 'gold'
  const showAtmosphere =
    isLivingAtmosphere(atmosphereId) && (effectOwnsFill || stableShortsPaint)
  const showVibeFooter = !hideVibeChrome && !isShorts && !!vibeLabel
  const showPreviewVibeChip = previewVibeChip && !!vibeLabel?.trim()

  const layout = useStageCardLayout({
    lyric,
    songTitle: displaySong,
    artistName: displayArtist,
    artworkUrl: artwork,
    vibeLabel,
    themeId: cardThemeId,
    includeVibePill: false,
    format: isShorts ? 'shorts' : 'feed',
    layoutVariant: isShorts ? 'shorts' : 'square',
    exportAtmosphereId: paintAtmosphere,
    shapeId: effectiveShape,
  }, cardWidth)

  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el) return
    const publish = (w: number) => {
      if (w && w > 0) setCardWidth(w)
    }
    publish(el.getBoundingClientRect().width)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w && w > 0) publish(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const shellPadding = layout && socialExport
    ? {
        padding: 0,
        borderRadius: isShorts ? 0 : layout.borderRadius,
        height: '100%',
        minHeight: '100%',
        width: '100%',
      }
    : layout
      ? {
          paddingTop: layout.padding.top,
          paddingRight: layout.padding.right,
          paddingBottom: layout.padding.bottom,
          paddingLeft: layout.padding.left,
          borderRadius: layout.borderRadius,
          minHeight: layout.outputHeight,
        }
      : {
          padding: socialExport ? 0 : '20px 52px 18px 20px',
          borderRadius: socialExport ? 0 : '16px',
          minHeight: undefined as number | undefined,
          height: socialExport ? '100%' : undefined,
          width: socialExport ? '100%' : undefined,
        }

  const shellStyle: CSSProperties = {
    position: 'relative',
    textAlign: 'left',
    overflow: 'hidden',
    isolation: 'isolate',
    border: `1px solid ${theme.border}`,
    boxSizing: 'border-box',
    background: theme.bg,
    transition: isShorts && shortsFeedStableLook
      ? 'none'
      : 'background 200ms var(--ease-out), border-color 200ms var(--ease-out)',
    ...shellPadding,
    ...style,
  }

  const fillLayerStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
    zIndex: 0,
    background: layout ? layout.background.base : theme.bg,
  }

  const highlightLayerStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
    zIndex: 1,
    pointerEvents: 'none',
    background: layout
      ? `linear-gradient(180deg, rgba(255,255,255,${layout.background.highlightTopOpacity}) 0%, transparent ${layout.background.highlightHeightFraction * 100}%)`
      : `linear-gradient(180deg, ${theme.markVariant === 'on-light' ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.04)'} 0%, transparent 28%)`,
  }

  const lyricStyle: CSSProperties = layout
    ? (() => {
      const base = stageCardLyricStyle(layout)
      if (lyricPreviewScale === 1) return base
      const px = layout.lyric.style.fontSize * lyricPreviewScale
      return { ...base, fontSize: px }
    })()
    : {
        fontFamily: LYRIC_FONT,
        fontStyle: 'normal' as const,
        fontSize: lyricPreviewScale > 1
          ? `clamp(1.5rem, 5.2vw, 2rem)`
          : 'clamp(1.35rem, 4.8vw, 1.85rem)',
        color: theme.ink,
        lineHeight: 1.35,
        margin: 0,
        whiteSpace: 'pre-line' as const,
        overflowWrap: 'normal' as const,
        wordBreak: 'keep-all' as const,
      }

  const markStyle: CSSProperties = layout
    ? { ...stageCardMarkStyle(layout), zIndex: 3 }
    : {
        position: 'absolute',
        top: '16px',
        right: '16px',
        zIndex: 3,
        width: '34px',
        height: '34px',
        borderRadius: '50%',
        background: theme.badgeFill,
        border: `1px solid ${theme.badgeStroke}`,
        boxShadow: theme.markVariant === 'on-light'
          ? '0 1px 0 rgba(255,255,255,0.22) inset'
          : '0 1px 0 rgba(255,255,255,0.08) inset',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
      }

  const markSymbolSize = layout?.mark.symbolSize ?? 22
  const watermarkPad = layout?.padding ?? { left: 16, bottom: 16, right: 16, top: 16 }
  const metaSongSize = layout?.meta?.song?.style.fontSize
  const metaArtistSize = layout?.meta?.artist?.style.fontSize
  const artSize = layout?.artwork?.width ?? (isShorts ? 56 : 48)
  const artRadius = artSize * (isShorts ? 10 / 56 : 8 / 48)
  const metaMarginTop = layout?.meta ? (layout.meta.y - layout.lyric.y - layout.lyric.height) : 14
  const feedShortsFixedLyric = isShorts && shortsFeedStableLook && hideShortsCreditRow

  return (
    <div ref={cardRef} style={socialExport ? { width: '100%', height: '100%' } : undefined}>
      <ComposeLyricCard style={shellStyle}>
        <div aria-hidden style={fillLayerStyle} />
        {artworkBackdrop && artwork ? (
          <>
            <div
              aria-hidden
              className="margo-stage-card-artwork-bg"
              style={{ backgroundImage: `url(${artwork})` }}
            />
            <div aria-hidden className="margo-stage-card-artwork-scrim" />
          </>
        ) : null}
        {!showAtmosphere && !artworkBackdrop ? <div aria-hidden style={highlightLayerStyle} /> : null}
        {showAtmosphere ? (
          <AtmospherePreviewRoom
            key={atmosphereId}
            personality={atmosphereId}
            tone={theme.markVariant === 'on-light' ? 'light' : 'dark'}
          />
        ) : null}
        {socialExport && layout && !(isShorts && hideShortsCreditRow) ? (
          <StageSocialCardLayers
            layout={layout}
            theme={theme}
            lyricFallback={lyric}
            songTitle={displaySong}
            artistName={displayArtist}
            artwork={artwork}
            vibeLabel={showPreviewVibeChip ? vibeLabel : null}
            onVibeChipClick={showPreviewVibeChip ? onVibeChipClick : undefined}
            hideMark={isShorts && hideShortsMark}
            lyricEnterClassName={
              isShorts && shortsLyricAnimate ? 'margo-feed-shorts-lyric--enter' : undefined
            }
          />
        ) : feedShortsFixedLyric ? null : brandWatermark ? (
          <div
            aria-hidden
            title="From Margo"
            style={{
              position: 'absolute',
              left: watermarkPad.left,
              bottom: watermarkPad.bottom,
              zIndex: 3,
              opacity: 0.18,
              pointerEvents: 'none',
              lineHeight: 0,
            }}
          >
            <MargoSymbol size={18} variant={markVariant} />
          </div>
        ) : (
          <div style={markStyle} aria-hidden>
            <MargoSymbol size={markSymbolSize} variant={markVariant} />
          </div>
        )}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            height: socialExport ? '100%' : undefined,
            visibility:
              socialExport && layout && !(isShorts && hideShortsCreditRow)
                ? 'hidden'
                : socialExport && !layout
                  ? 'hidden'
                  : undefined,
          }}
        >
          {feedShortsFixedLyric ? (
            <FeedShortsLyric
              lyric={lyric}
              ink={pickShortsBodyInk(theme.bg, theme.ink)}
              inkMuted={theme.inkMuted}
              animateIn={shortsLyricAnimate}
            />
          ) : (
            <p
              style={isShorts
                ? (layout
                  ? {
                    ...lyricStyle,
                    position: 'absolute',
                    left: layout.lyric.x,
                    top: layout.lyric.y,
                    width: layout.lyric.maxWidth,
                    margin: 0,
                  }
                  : {
                    ...lyricStyle,
                    opacity: 0,
                    margin: 0,
                  })
                : lyricStyle}
            >
              {layout && layout.lyric.lines.length > 0
                ? layout.lyric.lines.map((line, i) => (
                    <span
                      key={`${i}-${line.text}`}
                      style={{
                        display: 'block',
                        whiteSpace: 'pre',
                        marginTop: lyricLineOffset(layout, i),
                      }}
                    >
                      {line.text || '\u00a0'}
                    </span>
                  ))
                : (layout ? lyricDisplayText(layout) : lyric)}
            </p>
          )}

          {(songTitle || artistName) && !(isShorts && hideShortsCreditRow) ? (
            <div
              style={isShorts && layout?.meta
                ? {
                    position: 'absolute',
                    left: layout.meta.x,
                    top: layout.meta.y,
                    minWidth: 0,
                    maxWidth: layout.contentWidth,
                    display: showPreviewVibeChip ? 'flex' : undefined,
                    alignItems: showPreviewVibeChip ? 'center' : undefined,
                    justifyContent: showPreviewVibeChip ? 'space-between' : undefined,
                    gap: showPreviewVibeChip ? 8 : undefined,
                  }
                : {
                    marginTop: metaMarginTop,
                    minWidth: 0,
                    display: showPreviewVibeChip ? 'flex' : undefined,
                    alignItems: showPreviewVibeChip ? 'center' : undefined,
                    justifyContent: showPreviewVibeChip ? 'space-between' : undefined,
                    gap: showPreviewVibeChip ? 8 : undefined,
                  }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
              {songTitle ? (
                <p
                  style={{
                    margin: 0,
                    fontFamily: UI_FONT,
                    fontSize: metaSongSize ?? '0.78rem',
                    fontWeight: 700,
                    color: theme.ink,
                    lineHeight: 1.25,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {layout?.meta?.song?.text ?? songTitle}
                </p>
              ) : null}
              {artistName ? (
                <p
                  style={{
                    margin: songTitle ? '3px 0 0' : 0,
                    fontFamily: UI_FONT,
                    fontSize: metaArtistSize ?? '0.72rem',
                    fontWeight: 400,
                    color: theme.inkMuted,
                    lineHeight: 1.25,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {layout?.meta?.artist?.text ?? artistName}
                </p>
              ) : null}
              </div>
              {showPreviewVibeChip ? (
                onVibeChipClick ? (
                  <button
                    type="button"
                    className="margo-preview-vibe-chip"
                    style={{ fontFamily: UI_FONT }}
                    aria-label={`Vibe: ${vibeLabel}. Open vibe picker.`}
                    onClick={onVibeChipClick}
                  >
                    {vibeLabel}
                  </button>
                ) : (
                  <span
                    className="margo-preview-vibe-chip"
                    style={{ fontFamily: UI_FONT, cursor: 'default' }}
                    aria-label={`Mood: ${vibeLabel}`}
                  >
                    {sentenceCaseLabel(vibeLabel || '')}
                  </span>
                )
              ) : null}
            </div>
          ) : null}

          {artwork && !(isShorts && hideShortsCreditRow) ? (
            <img
              src={artwork}
              alt=""
              style={{
                width: artSize,
                height: artSize,
                borderRadius: artRadius,
                objectFit: 'cover',
                position: isShorts && layout?.artwork ? 'absolute' : undefined,
                left: isShorts && layout?.artwork ? layout.artwork.x : undefined,
                top: isShorts && layout?.artwork ? layout.artwork.y : undefined,
                marginTop: isShorts ? 0 : layout?.artwork
                  ? layout.artwork.y - (layout.meta
                    ? layout.meta.y + layout.meta.height
                    : layout.lyric.y + layout.lyric.height)
                  : 14,
                display: 'block',
              }}
            />
          ) : null}

          {(canPlay || listenUrl) && !(isShorts && hideShortsCreditRow) ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: isShorts ? 'flex-end' : undefined,
                marginTop: isShorts ? 0 : '16px',
                gap: '12px',
                minHeight: 'var(--margo-touch-min)',
                position: isShorts ? 'absolute' : undefined,
                right: isShorts && layout ? layout.padding.right : undefined,
                top: isShorts && layout
                  ? (layout.artwork
                    ? layout.artwork.y + (layout.artwork.height - 44) / 2
                    : layout.meta
                      ? layout.meta.y + (layout.meta.height - 44) / 2
                      : undefined)
                  : undefined,
                bottom: isShorts && !(layout?.artwork || layout?.meta) ? 36 : undefined,
                zIndex: 4,
              }}
            >
              {canPlay ? (
                <button
                  type="button"
                  onClick={onPlay}
                  aria-label={playControlLabel ?? (playing ? 'Pause' : 'Play')}
                  style={{
                    ...playControlStyle,
                    width: isShorts && playControlLabel ? 'auto' : isShorts ? 44 : playControlStyle.width,
                    height: isShorts ? 44 : playControlStyle.height,
                    minWidth: playControlLabel ? 44 : undefined,
                    padding: playControlLabel ? '0 14px' : 0,
                    background: theme.markVariant === 'on-light' ? 'rgba(7,6,10,0.1)' : 'rgba(255,255,255,0.12)',
                    border: `1px solid ${theme.markVariant === 'on-light' ? 'rgba(7,6,10,0.14)' : 'rgba(255,255,255,0.16)'}`,
                    cursor: 'pointer',
                    fontFamily: UI_FONT,
                    fontSize: playControlLabel ? '0.65rem' : undefined,
                    fontWeight: playControlLabel ? 700 : undefined,
                    letterSpacing: playControlLabel ? '0.5px' : undefined,
                    textTransform: playControlLabel ? 'uppercase' : undefined,
                    color: theme.ink,
                  }}
                >
                  {playControlLabel ? playControlLabel : (
                    <PlayPauseIcon playing={playing} buffering={buffering} size={14} color={theme.ink} />
                  )}
                </button>
              ) : listenUrl ? (
                <a
                  href={listenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Listen on external service"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 'var(--margo-touch-min)',
                    height: 'var(--margo-touch-min)',
                    textDecoration: 'none',
                    fontFamily: UI_FONT,
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    letterSpacing: '0.2px',
                    color: theme.ink,
                  }}
                >
                  <ShareIcon size={14} color="currentColor" />
                </a>
              ) : null}
            </div>
          ) : null}

          {showVibeFooter && vibeLabel && canPickVibe && onVibeSelect ? (
            <div style={{
              marginTop: isShorts ? 0 : '16px',
              position: isShorts ? 'absolute' : undefined,
              right: isShorts && layout ? layout.padding.right : undefined,
              top: isShorts && layout?.vibePill ? layout.vibePill.rect.y : undefined,
              bottom: isShorts && layout && !layout.vibePill ? layout.padding.bottom : undefined,
              zIndex: 4,
            }}>
              <MomentComposeVibePicker
                variant="stage"
                theme={theme}
                vibeLabel={vibeLabel}
                suggestedVibeLabel={suggestedVibeLabel}
                onVibeSelect={onVibeSelect}
              />
            </div>
          ) : null}
        </div>
      </ComposeLyricCard>
    </div>
  )
}
