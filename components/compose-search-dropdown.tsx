'use client'

import { useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { MusicNoteIcon, PlayIcon } from '@/components/icons'
import { highlightSearchText } from '@/lib/search-highlight'
import { UI_FONT } from '@/lib/fonts'
import {
  LYRIC_BACK_KEYBOARD_THRESHOLD_PX,
  panelSearchDropdownFillBelow,
  panelSearchDropdownFrame,
  visualKeyboardInsetPx,
} from '@/lib/lyric-back-keyboard'
import { compactArtworkUrl } from '@/lib/compact-artwork-url'

export interface ComposeSearchHit {
  id: string
  title: string
  artist: string
  artwork: string
  source: 'margo' | 'genius' | 'apple'
  margoSongId?: string
  audioUrl?: string | null
  /** Real external listen URL from search (iTunes trackViewUrl or Genius page) */
  externalListenUrl?: string | null
}

function sourceLabel(s: ComposeSearchHit['source']) {
  if (s === 'margo') return 'On Margo'
  if (s === 'genius') return 'Genius'
  return 'Apple Music'
}

interface ComposeSearchDropdownProps {
  open: boolean
  loading: boolean
  results: ComposeSearchHit[]
  highlightQuery?: string
  onSelect: (result: ComposeSearchHit) => void
  onClose: () => void
  /** Stage landing — no source badges, catalog play hint, stage empty copy. */
  variant?: 'compose' | 'stage' | 'panel'
  /** When variant is panel, anchor the listbox to this element (portaled, fixed). */
  anchorRef?: React.RefObject<HTMLElement | null>
  /** Inline stage/compose: cap list height below the field (keyboard-aware). */
  listMaxHeightPx?: number
}

const STAGE_PLAY_HINT = {
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '28px',
  borderRadius: '50%',
  background: 'var(--gold-faint)',
  border: '1px solid var(--gold-border)',
} as const

const PANEL_SCRIM_Z = 240
const PANEL_LIST_Z = 241

type AnchorMeasure = {
  rect: DOMRect
  offsetTop: number
  height: number
  innerHeight: number
}

function useAnchorRect(
  open: boolean,
  enabled: boolean,
  anchorRef?: React.RefObject<HTMLElement | null>,
) {
  const [measure, setMeasure] = useState<AnchorMeasure | null>(null)

  useLayoutEffect(() => {
    if (!open || !enabled || !anchorRef?.current) {
      setMeasure(null)
      return
    }
    const el = anchorRef.current
    const update = () => {
      const vv = window.visualViewport
      setMeasure({
        rect: el.getBoundingClientRect(),
        offsetTop: vv?.offsetTop ?? 0,
        height: vv?.height ?? window.innerHeight,
        innerHeight: window.innerHeight,
      })
    }
    update()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(el)
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    const vv = window.visualViewport
    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', update)
    return () => {
      ro?.disconnect()
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
      vv?.removeEventListener('resize', update)
      vv?.removeEventListener('scroll', update)
    }
  }, [open, enabled, anchorRef])

  return measure
}

function ResultsList({
  loading,
  displayResults,
  highlightQuery,
  isStage,
  isPanel,
  onSelect,
}: {
  loading: boolean
  displayResults: ComposeSearchHit[]
  highlightQuery: string
  isStage: boolean
  isPanel?: boolean
  onSelect: (result: ComposeSearchHit) => void
}) {
  return (
    <div onMouseDown={(e) => e.preventDefault()}>
    <>
      {loading && (
        <div
          className={isPanel ? 'compose-search-row compose-search-row--panel compose-search-row--loading' : undefined}
          style={isPanel ? undefined : {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '10px',
            padding: '20px',
          }}
          role="status"
          aria-live="polite"
        >
          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px' }}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                style={{
                  width: '6px', height: '6px', borderRadius: '50%',
                  background: 'var(--gold)', opacity: 0.5,
                  animation: 'margo-bounce-dot 1s ease-in-out infinite', animationDelay: `${i * 150}ms`,
                }}
              />
            ))}
          </div>
          <span style={{
            fontFamily: UI_FONT,
            fontSize: isPanel ? '0.72rem' : '0.82rem',
            color: 'var(--text-muted)',
            letterSpacing: '0.02em',
          }}
          >
            Searching songs…
          </span>
        </div>
      )}
      {!loading && displayResults.length === 0 && (
        <p style={{ textAlign: 'center', padding: '18px', fontFamily: UI_FONT, color: 'var(--text-muted)', fontSize: '0.82rem' }}>
          No songs found
        </p>
      )}
      {displayResults.map((result, index) => {
        const isHosted = result.source === 'margo'
        const showPlayHint = isStage && isHosted && !!result.audioUrl
        const isLast = index === displayResults.length - 1
        return (
          <button
            key={result.source + '-' + result.id}
            type="button"
            role="option"
            className={
              'compose-search-row'
              + (isStage ? ' compose-search-row--stage' : '')
              + (isPanel ? ' compose-search-row--panel margo-song-row' : '')
            }
            onClick={() => onSelect(result)}
            style={isPanel ? undefined : {
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: isStage ? '12px' : '16px',
              padding: isStage ? '12px 14px' : '14px 16px',
              minHeight: 'var(--margo-touch-min)',
              background: 'none',
              border: 'none',
              borderBottom: !isStage && !isLast ? '1px solid var(--border)' : 'none',
              cursor: 'pointer',
              textAlign: 'left',
              boxSizing: 'border-box',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            {result.artwork ? (
              <img
                src={compactArtworkUrl(result.artwork, isPanel ? 64 : 100) || result.artwork}
                alt=""
                className={isPanel ? 'compose-search-row__art margo-song-row__art' : undefined}
                style={isPanel ? undefined : {
                  width: isStage ? '44px' : '48px',
                  height: isStage ? '44px' : '48px',
                  borderRadius: isStage ? '6px' : '8px',
                  objectFit: 'cover',
                  flexShrink: 0,
                  background: 'var(--surface-2)',
                }}
              />
            ) : (
              <div
                className={isPanel ? 'compose-search-row__art compose-search-row__art--empty margo-song-row__art margo-song-row__art--empty' : undefined}
                style={isPanel ? undefined : {
                  width: isStage ? '44px' : '48px',
                  height: isStage ? '44px' : '48px',
                  borderRadius: isStage ? '6px' : '8px',
                  flexShrink: 0,
                  background: 'var(--surface-2)',
                }}
              />
            )}
            <div className={isPanel ? 'compose-search-row__meta margo-song-row__meta' : undefined} style={isPanel ? undefined : { flex: 1, minWidth: 0 }}>
              <p
                className={isPanel ? 'compose-search-row__title margo-song-row__title' : undefined}
                style={isPanel ? undefined : {
                  fontFamily: UI_FONT,
                  color: 'var(--text)',
                  fontSize: isStage ? '0.9rem' : '0.95rem',
                  fontWeight: 600,
                  marginBottom: '2px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {highlightSearchText(result.title, highlightQuery)}
              </p>
              <p
                className={isPanel ? 'compose-search-row__artist margo-song-row__artist' : undefined}
                style={isPanel ? undefined : {
                  fontFamily: UI_FONT,
                  color: 'var(--text-secondary)',
                  fontSize: isStage ? '0.78rem' : '0.82rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {highlightSearchText(result.artist, highlightQuery)}
              </p>
            </div>
            {isStage ? (
              showPlayHint ? (
                <span style={STAGE_PLAY_HINT} aria-hidden>
                  <PlayIcon size={14} color="var(--gold)" />
                </span>
              ) : null
            ) : isPanel ? (
              isHosted ? (
                <span className="compose-search-row__margo" aria-label="On Margo">
                  <MusicNoteIcon size={11} color="var(--gold)" />
                </span>
              ) : null
            ) : (
              <span
                style={{
                  flexShrink: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.75rem',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  padding: '2px 8px',
                  borderRadius: '50px',
                  fontFamily: UI_FONT,
                  color: isHosted ? 'var(--gold)' : 'var(--text-muted)',
                  background: isHosted ? 'var(--gold-faint)' : 'transparent',
                  border: `1px solid ${isHosted ? 'var(--gold-border)' : 'var(--border)'}`,
                }}
              >
                {isHosted && <MusicNoteIcon size={10} color="var(--gold)" />}
                {sourceLabel(result.source)}
              </span>
            )}
          </button>
        )
      })}
    </>
    </div>
  )
}

/**
 * Inline song-search dropdown — anchored under the search field.
 * Panel variant portals a fixed listbox so feed cards never clip results.
 */
export function ComposeSearchDropdown({
  open,
  loading,
  results,
  highlightQuery = '',
  onSelect,
  onClose,
  variant = 'compose',
  anchorRef,
  listMaxHeightPx,
}: ComposeSearchDropdownProps) {
  const [mounted, setMounted] = useState(false)
  const isStage = variant === 'stage'
  const isPanel = variant === 'panel'
  const displayResults = isStage ? results.slice(0, 8) : results
  const anchorMeasure = useAnchorRect(open, isPanel, anchorRef)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!open) return null

  const inlineMaxHeight =
    listMaxHeightPx != null && listMaxHeightPx > 0
      ? `${listMaxHeightPx}px`
      : isStage
        ? 'var(--margo-landing-search-dropdown-max-h, min(52dvh, calc(var(--margo-vv-height, 100dvh) * 0.42), 420px, calc(var(--margo-vv-height, 100dvh) - var(--margo-page-bottom) - 160px)))'
        : 'min(52dvh, calc(var(--margo-vv-height, 100dvh) * 0.42), 420px, calc(var(--margo-vv-height, 100dvh) - var(--margo-page-bottom) - 160px))'

  const listboxStyle: React.CSSProperties = {
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    touchAction: 'pan-y',
    WebkitOverflowScrolling: 'touch',
    background: isStage ? 'var(--surface-elevated)' : 'var(--surface)',
    border: `1px solid ${isStage ? 'var(--border-hi)' : 'var(--border)'}`,
    borderRadius: isStage ? '14px' : '16px',
    boxShadow: isStage
      ? '0 0 0 1px rgba(0,0,0,0.4), 0 16px 40px rgba(0,0,0,0.55), 0 4px 12px rgba(0,0,0,0.35)'
      : '0 12px 32px rgba(0,0,0,0.45)',
  }

  if (isPanel && mounted && anchorMeasure) {
    const anchorRect = anchorMeasure.rect
    const pageBottomRaw = typeof window !== 'undefined'
      ? getComputedStyle(document.documentElement).getPropertyValue('--margo-page-bottom')
      : ''
    const pageBottom = Number.parseFloat(pageBottomRaw) || 88
    const keyboardOpen = visualKeyboardInsetPx({
      innerHeight: anchorMeasure.innerHeight,
      viewportHeight: anchorMeasure.height,
      offsetTop: anchorMeasure.offsetTop,
    }) > LYRIC_BACK_KEYBOARD_THRESHOLD_PX
    const frameBelow = panelSearchDropdownFillBelow({
      anchorBottom: anchorRect.bottom,
      offsetTop: anchorMeasure.offsetTop,
      viewportHeight: anchorMeasure.height,
      bottomInset: keyboardOpen ? 8 : pageBottom,
    })
    const frameSmart = panelSearchDropdownFrame({
      anchorTop: anchorRect.top,
      anchorBottom: anchorRect.bottom,
      offsetTop: anchorMeasure.offsetTop,
      viewportHeight: anchorMeasure.height,
      bottomInset: keyboardOpen ? 8 : pageBottom,
      gap: 8,
      maxCap: 360,
    })
    const useSmart = frameSmart.maxHeight >= 120 && frameSmart.maxHeight < frameBelow.maxHeight * 0.85
    const { top, maxHeight: rawMax } = useSmart ? frameSmart : frameBelow
    const maxHeight = Math.max(rawMax, displayResults.length > 0 ? 132 : rawMax)
    const panelEl = (anchorRef?.current?.closest('.margo-post-card__lb-panel')
      || anchorRef?.current?.closest('.margo-post-detail-lb')
      || anchorRef?.current?.closest('.margo-lb-focus')) as HTMLElement | null
    const panelRect = panelEl?.getBoundingClientRect()
    const left = panelRect?.left ?? anchorRect.left
    const width = panelRect?.width ?? anchorRect.width

    const portalNode = (
      <>
        <button
          type="button"
          aria-label="Dismiss search"
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: PANEL_SCRIM_Z,
            border: 'none',
            padding: 0,
            margin: 0,
            background: 'rgba(0,0,0,0.35)',
            cursor: 'default',
          }}
        />
        <div
          role="listbox"
          aria-label="Song search results"
          data-lb-search-list="1"
          style={{
            ...listboxStyle,
            position: 'fixed',
            zIndex: PANEL_LIST_Z,
            left,
            width,
            top,
            maxHeight,
            borderRadius: '12px',
          }}
        >
          <ResultsList
            loading={loading}
            displayResults={displayResults}
            highlightQuery={highlightQuery}
            isStage={isStage}
            isPanel
            onSelect={onSelect}
          />
        </div>
      </>
    )
    return createPortal(portalNode, document.body)
  }

  return (
    <>
      <style>{`
        .compose-search-row { transition: background 120ms ease; }
        .compose-search-row:active { background: rgba(255,255,255,0.06); }
        .compose-search-row--stage:not(:last-child) {
          border-bottom: 1px solid var(--border);
        }
      `}</style>
      <button
        type="button"
        aria-label="Dismiss search"
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 54,
          border: 'none',
          padding: 0,
          margin: 0,
          background: isStage ? 'var(--stage-scrim)' : 'transparent',
          cursor: 'default',
        }}
      />
      <div
        role="listbox"
        aria-label="Song search results"
        style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          marginTop: '6px',
          zIndex: 55,
          maxHeight: inlineMaxHeight,
          ...listboxStyle,
        }}
      >
        <ResultsList
          loading={loading}
          displayResults={displayResults}
          highlightQuery={highlightQuery}
          isStage={isStage}
          isPanel={isPanel}
          onSelect={onSelect}
        />
      </div>
    </>
  )
}
