'use client'

import { useRef } from 'react'
import { PlayPauseIcon } from '@/components/play-pause-icon'
import { CardOverflowMenu } from '@/components/card-overflow-menu'
import { VibeTagPill } from '@/components/vibe-tag-pill'
import { buildSnippetQueueOverflowItems } from '@/components/song-card-actions'
import { useWarmAudioUrlOnVisible } from '@/hooks/useWarmAudioUrl'
import { normalizeMomentLineText, type LyricMoment } from '@/lib/lyric-moments-board'
import { AtmosphereLayer } from '@/components/atmosphere-layer'
import { UI_FONT } from '@/lib/fonts'

export function LyricMomentCard({
  moment,
  isPlaying,
  isBuffering,
  variant = 'row',
  onClick,
  onPlay,
  onSelectVibe,
  onPlayNext,
  onAddQueue,
}: {
  moment: LyricMoment
  isPlaying: boolean
  isBuffering?: boolean
  variant?: 'row' | 'grid' | 'discover'
  onClick: () => void
  onPlay: (e: React.MouseEvent) => void
  onSelectVibe: (vibe: string) => void
  onPlayNext: () => void
  onAddQueue: () => void
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  useWarmAudioUrlOnVisible(moment.audioUrl, cardRef, true, moment.start)
  const primaryVibe = moment.vibes[0]
  const isCatalogGrid = variant === 'grid'
  const isDiscover = variant === 'discover'
  const isCompactCard = isCatalogGrid || isDiscover
  const playSize = isCompactCard ? 28 : undefined
  const lineText = normalizeMomentLineText(moment.line)
  return (
    <div
      ref={cardRef}
      onClick={onClick}
      className={
        (isDiscover ? 'moment-card discover-home-moment-card' : 'moment-card')
        + (isCompactCard ? ' margo-card--has-corner-menu' : '')
      }
      style={{
        flexShrink: variant === 'row' || isDiscover ? 0 : undefined,
        width: variant === 'row' ? '240px' : isDiscover ? undefined : '100%',
        scrollSnapAlign: variant === 'row' || isDiscover ? 'start' : undefined,
        padding: isDiscover ? '12px' : '16px',
        background: isDiscover
          ? 'var(--surface)'
          : (isPlaying ? 'rgba(232,197,71,0.06)' : 'rgba(255,255,255,0.025)'),
        border: `1px solid ${isPlaying && isCompactCard ? 'var(--gold)' : isPlaying ? 'rgba(232,197,71,0.28)' : 'rgba(255,255,255,0.08)'}`,
        borderRadius: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        cursor: 'pointer',
        transition: 'border-color 200ms ease, background 200ms ease',
        boxSizing: 'border-box',
        height: '100%',
        minHeight: isCompactCard ? '168px' : undefined,
        maxHeight: isCompactCard ? '200px' : undefined,
        position: 'relative',
        isolation: 'isolate',
      }}
    >
      <AtmosphereLayer variant="card" songId={moment.songId} lineText={moment.line} />
      {isCompactCard ? (
        <div className="margo-card-corner-menu-host">
          <div className="margo-card-corner-menu">
            <CardOverflowMenu
              corner
              items={buildSnippetQueueOverflowItems({
                canQueue: !!moment.audioUrl,
                onPlayNext,
                onAdd: onAddQueue,
              })}
            />
          </div>
        </div>
      ) : null}
      <div
        className={isCompactCard ? 'margo-card-vibe-row' : undefined}
        style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          {primaryVibe && (
            <VibeTagPill
              vibe={primaryVibe}
              size={isDiscover ? 'discover' : 'default'}
              onClick={(e) => { e.stopPropagation(); onSelectVibe(primaryVibe) }}
            />
          )}
        </div>
        {!isCompactCard ? (
          <CardOverflowMenu
            items={buildSnippetQueueOverflowItems({
              canQueue: !!moment.audioUrl,
              onPlayNext,
              onAdd: onAddQueue,
            })}
          />
        ) : null}
      </div>
      <p style={{
        fontFamily: 'var(--font-lora), serif', fontStyle: 'normal',
        fontSize: isCompactCard ? '13px' : '0.88rem',
        color: 'var(--text)', lineHeight: isCompactCard ? 1.35 : 1.5, margin: 0, whiteSpace: 'pre-line',
        display: '-webkit-box',
        WebkitLineClamp: isCompactCard ? 4 : 4,
        WebkitBoxOrient: 'vertical', overflow: 'hidden',
        minHeight: isCompactCard ? undefined : '4.2em',
      }}>&ldquo;{lineText}&rdquo;</p>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto' }}>
        <div style={{ minWidth: 0 }}>
          <p style={{
            fontFamily: UI_FONT,
            fontSize: '0.75rem',
            fontWeight: 500,
            color: 'var(--text)',
            textTransform: 'none',
            letterSpacing: 0,
            margin: 0,
            ...(isCompactCard
              ? {
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical' as const,
                overflow: 'hidden',
              }
              : {
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }),
          }}>
            {moment.songTitle}{isPlaying && isCompactCard ? ' · Playing' : ''}
          </p>
          {!isCompactCard ? (
            <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{moment.artist}</p>
          ) : null}
        </div>
        <button type="button" onClick={onPlay} className="margo-btn margo-btn--icon" style={{
          width: playSize ? 'var(--margo-btn-touch)' : 'var(--margo-touch-min)',
          height: playSize ? 'var(--margo-btn-touch)' : 'var(--margo-touch-min)',
          borderRadius: '50%', flexShrink: 0,
          background: 'var(--surface-2)',
          border: '1px solid var(--border-hi)', cursor: 'pointer',
          padding: playSize ? 'calc((var(--margo-btn-touch) - var(--margo-btn-h-icon)) / 2)' : undefined,
        }}>
          <PlayPauseIcon playing={isPlaying} buffering={!!isBuffering} size={isCompactCard ? 12 : 15} color="var(--text-secondary)" />
        </button>
      </div>
    </div>
  )
}
