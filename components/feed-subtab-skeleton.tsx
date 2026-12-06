'use client'

import type { CSSProperties } from 'react'
import type { FeedContentTab } from '@/lib/feed-content-tab'
import { computeShortsCardDimensions } from '@/lib/shorts-frame-layout'

type Props = {
  tab: FeedContentTab
  viewportWidth?: number
  scrollAreaHeight?: number
}

function ShimmerBlock({ style }: { style?: CSSProperties }) {
  return (
    <span
      className="margo-feed-skeleton-block"
      aria-hidden
      style={style}
    />
  )
}

export function FeedSubtabSkeleton({ tab, viewportWidth = 390, scrollAreaHeight = 520 }: Props) {
  if (tab === 'shorts') {
    const { frameWidthPx, frameHeightPx } = computeShortsCardDimensions(viewportWidth, scrollAreaHeight)
    return (
      <div className="margo-feed-shorts-skeleton" aria-busy aria-label="Loading Shorts">
        <div
          className="margo-feed-shorts-skeleton__card"
          style={{ width: frameWidthPx, height: frameHeightPx }}
        >
          <ShimmerBlock style={{ width: '72%', height: '12%', margin: '28% auto 0', borderRadius: '0.5em' }} />
          <ShimmerBlock style={{ width: '77%', height: '14%', position: 'absolute', left: '11.5%', bottom: '12%' }} />
        </div>
      </div>
    )
  }

  if (tab === 'memories' || tab === 'echoes') {
    return (
      <div className="margo-feed-grid-skeleton" aria-busy>
        {Array.from({ length: tab === 'memories' ? 4 : 3 }, (_, i) => (
          <div key={i} className="margo-feed-grid-skeleton__card">
            <ShimmerBlock style={{ width: '100%', aspectRatio: tab === 'memories' ? '4/5' : '16/9' }} />
            <ShimmerBlock style={{ width: '70%', height: 14, marginTop: 10 }} />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="margo-feed-lyrics-skeleton" aria-busy>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="margo-feed-lyrics-skeleton__card">
          <ShimmerBlock style={{ width: '88%', height: 18, marginBottom: 12 }} />
          <ShimmerBlock style={{ width: '100%', height: 72 }} />
          <ShimmerBlock style={{ width: '40%', height: 12, marginTop: 14 }} />
        </div>
      ))}
    </div>
  )
}