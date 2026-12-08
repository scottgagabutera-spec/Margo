'use client'

import type { MemoryPublic } from '@/lib/memory/types'
import { MemoryResonateButton } from '@/components/memory-resonate-button'
import { MemoryViewCount } from '@/components/memory-view-count'
import { memoryKindChipLabel, memoryKindChipShowsPlay } from '@/lib/memory/tile-kind-chip-label'
import { UI_FONT } from '@/lib/fonts'

const uiFont = UI_FONT

function TilePlayIcon() {
  return (
    <svg width={10} height={10} viewBox="0 0 24 24" aria-hidden className="margo-shelf-tile__chip-play">
      <path d="M7 4l13 8-13 8z" fill="currentColor" />
    </svg>
  )
}

export function MemoryShelfTileOverlays({
  memory,
  onMemoryChange,
  resonateStopPropagation = false,
}: {
  memory: MemoryPublic
  onMemoryChange?: (m: MemoryPublic) => void
  resonateStopPropagation?: boolean
}) {
  const chip = memoryKindChipLabel(memory)
  const showPlay = memoryKindChipShowsPlay(memory)

  return (
    <>
      <span className="margo-memory-kind-chip margo-shelf-tile__chip" style={{ fontFamily: uiFont }}>
        {showPlay ? <TilePlayIcon /> : null}
        {chip}
      </span>
      <span className="margo-shelf-tile__stats">
        <MemoryViewCount count={memory.viewCount} className="margo-shelf-tile__pill margo-shelf-tile__views-pill" />
        {onMemoryChange ? (
          <span
            className="margo-shelf-tile__pill margo-shelf-tile__heart-pill"
            onClick={resonateStopPropagation ? (e) => e.stopPropagation() : undefined}
            onKeyDown={resonateStopPropagation ? (e) => e.stopPropagation() : undefined}
            role="presentation"
          >
            <MemoryResonateButton memory={memory} onMemoryChange={onMemoryChange} overlay compact />
          </span>
        ) : null}
      </span>
    </>
  )
}