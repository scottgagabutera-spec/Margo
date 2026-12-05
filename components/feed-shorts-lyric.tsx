'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { LYRIC_FONT } from '@/lib/fonts'
import { buildCanvasTextMeasure } from '@/lib/moment-export/layout'
import {
  FEED_SHORTS_AUX_GAP_EM,
  FEED_SHORTS_AUX_SCALE,
  FEED_SHORTS_LYRIC_LINE_HEIGHT,
  FEED_SHORTS_LYRIC_MIN_PX,
  FEED_SHORTS_LYRIC_PAD_CQW,
  FEED_SHORTS_LYRIC_VERTICAL_FRAC,
  layoutFeedShortsLyricDisplayRows,
  type FeedShortsLyricDisplayRow,
} from '@/lib/feed-shorts-lyric-layout'

type Props = {
  lyric: string
  ink: string
  inkMuted?: string
  className?: string
  /** Settled slide — triggers one-shot enter motion. */
  animateIn?: boolean
}

export function FeedShortsLyric({ lyric, ink, inkMuted, className, animateIn = false }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [rows, setRows] = useState<FeedShortsLyricDisplayRow[] | null>(null)
  const [mainSizeCqw, setMainSizeCqw] = useState(7.6)

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const measure = buildCanvasTextMeasure(ctx)

    const publish = () => {
      const card = host.closest('.margo-shorts-canvas') as HTMLElement | null
      const cardW = card?.getBoundingClientRect().width ?? host.getBoundingClientRect().width
      if (!cardW) return
      const laid = layoutFeedShortsLyricDisplayRows(lyric, cardW, measure)
      setRows(laid.rows)
      setMainSizeCqw(laid.mainSizeCqw)
      host.style.setProperty('--margo-shorts-lyric-main-cqw', `${laid.mainSizeCqw}cqw`)
      host.style.setProperty('--margo-shorts-lyric-aux-cqw', `${laid.mainSizeCqw * FEED_SHORTS_AUX_SCALE}cqw`)
      const mainPx = Math.max(FEED_SHORTS_LYRIC_MIN_PX, (laid.mainSizeCqw / 100) * cardW)
      host.style.setProperty('--margo-shorts-lyric-main-px', `${mainPx}px`)
    }

    publish()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(publish)
    ro.observe(host)
    const card = host.closest('.margo-shorts-canvas')
    if (card) ro.observe(card)
    return () => ro.disconnect()
  }, [lyric])

  const muted = inkMuted ?? ink

  const style: CSSProperties = {
    position: 'absolute',
    left: '50%',
    top: `${FEED_SHORTS_LYRIC_VERTICAL_FRAC * 100}%`,
    transform: 'translate(-50%, -50%)',
    width: '100%',
    margin: 0,
    padding: `0 ${FEED_SHORTS_LYRIC_PAD_CQW}cqw`,
    boxSizing: 'border-box',
    color: ink,
    fontFamily: LYRIC_FONT,
    textAlign: 'center',
    pointerEvents: 'none',
    maxHeight: '52%',
    overflow: 'hidden',
    fontSize: `max(${FEED_SHORTS_LYRIC_MIN_PX}px, var(--margo-shorts-lyric-main-cqw, ${mainSizeCqw}cqw))`,
    lineHeight: FEED_SHORTS_LYRIC_LINE_HEIGHT,
  }

  const blockClass = [
    className ?? 'margo-feed-shorts-lyric',
    animateIn ? 'margo-feed-shorts-lyric--enter' : '',
  ].filter(Boolean).join(' ')

  return (
    <div ref={hostRef} className={blockClass} style={style} aria-hidden={false}>
      {rows?.map((row, i) => {
        const prev = rows[i - 1]
        const isAux = row.role === 'auxiliary'
        const marginTop =
          isAux && prev && prev.role === 'primary' && prev.text !== '' && row.text !== ''
            ? `${FEED_SHORTS_AUX_GAP_EM}em`
            : 0
        return (
          <span
            key={`${i}-${row.text}-${row.role}`}
            className={row.balancedWrap ? 'margo-feed-shorts-lyric__balanced' : undefined}
            style={{
              display: 'block',
              whiteSpace: row.balancedWrap ? 'normal' : 'pre-wrap',
              marginTop,
              fontSize: isAux
                ? `max(${FEED_SHORTS_LYRIC_MIN_PX * FEED_SHORTS_AUX_SCALE}px, var(--margo-shorts-lyric-aux-cqw, ${mainSizeCqw * FEED_SHORTS_AUX_SCALE}cqw))`
                : undefined,
              lineHeight: FEED_SHORTS_LYRIC_LINE_HEIGHT,
              fontStyle: isAux ? 'italic' : 'normal',
              fontWeight: 400,
              color: isAux ? muted : ink,
              opacity: isAux ? 0.82 : 1,
            }}
          >
            {row.text || '\u00a0'}
          </span>
        )
      })}
      {!rows ? (
        <span style={{ whiteSpace: 'pre-line', lineHeight: FEED_SHORTS_LYRIC_LINE_HEIGHT }}>{lyric}</span>
      ) : null}
    </div>
  )
}