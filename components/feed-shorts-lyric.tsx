'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { LYRIC_FONT } from '@/lib/fonts'
import { buildCanvasTextMeasure } from '@/lib/moment-export/layout'
import {
  FEED_SHORTS_LYRIC_TYPE,
  feedShortsLyricTopPx,
  resolveFeedShortsLyricLayout,
  type FeedShortsLyricLayout,
} from '@/lib/feed-shorts-lyric-presentation'

type Props = {
  lyric: string
  ink: string
  className?: string
}

export function FeedShortsLyric({ lyric, ink, className }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<FeedShortsLyricLayout | null>(null)
  const [topPx, setTopPx] = useState<number | null>(null)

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
      const frameH = card?.getBoundingClientRect().height ?? host.getBoundingClientRect().height
      if (!cardW) return
      const next = resolveFeedShortsLyricLayout(lyric, cardW, measure)
      setLayout(next)
      setTopPx(feedShortsLyricTopPx(frameH || cardW * (16 / 9), next.heightPx))
      host.style.setProperty('--margo-feed-shorts-lyric-w', `${next.widthPx}px`)
    }

    publish()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(publish)
    ro.observe(host)
    const card = host.closest('.margo-shorts-canvas')
    if (card) ro.observe(card)
    return () => ro.disconnect()
  }, [lyric])

  const style: CSSProperties = {
    position: 'absolute',
    left: '50%',
    transform: 'translateX(-50%)',
    width: layout ? layout.widthPx : 'var(--margo-feed-shorts-lyric-w, 288px)',
    top: topPx ?? '42%',
    margin: 0,
    color: ink,
    fontFamily: LYRIC_FONT,
    textAlign: 'left',
    pointerEvents: 'none',
    maxHeight: '62%',
    overflow: 'hidden',
  }

  const stanzaGap = FEED_SHORTS_LYRIC_TYPE.minFontSize * FEED_SHORTS_LYRIC_TYPE.stanzaGapEm

  return (
    <div ref={hostRef} className={className ?? 'margo-feed-shorts-lyric'} style={style} aria-hidden={false}>
      {layout?.rows.map((row, i) => {
        const prev = layout.rows[i - 1]
        const marginTop =
          i > 0 && prev && !row.continuation && prev.text !== '' && row.text !== ''
            ? stanzaGap
            : 0
        return (
          <span
            key={`${i}-${row.text}`}
            style={{
              display: 'block',
              whiteSpace: 'pre',
              marginTop,
              fontSize: row.fontSize,
              lineHeight: FEED_SHORTS_LYRIC_TYPE.lineHeight,
              fontStyle: 'normal',
              fontWeight: 400,
              opacity: row.role === 'auxiliary' ? 0.92 : 1,
            }}
          >
            {row.text || '\u00a0'}
          </span>
        )
      })}
      {!layout ? (
        <span style={{ whiteSpace: 'pre-line', fontSize: 'var(--feed-type-lyric)' }}>{lyric}</span>
      ) : null}
    </div>
  )
}