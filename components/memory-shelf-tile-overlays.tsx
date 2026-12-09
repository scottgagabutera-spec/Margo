'use client'

import type { MemoryPublic } from '@/lib/memory/types'
import { MemoryResonateButton } from '@/components/memory-resonate-button'
import { MemoryViewCount } from '@/components/memory-view-count'
import { memoryKindChipLabel, memoryKindChipShowsPlay } from '@/lib/memory/tile-kind-chip-label'
import { MemoryIconPlay } from '@/components/memory-ui-icons'
import { UI_FONT } from '@/lib/fonts'

const uiFont = UI_FONT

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
        {showPlay ? <MemoryIconPlay size={10} className="margo-shelf-tile__chip-play" /> : null}
        {chip}
      </span>
      <span className="margo-shelf-tile__stats">
        <MemoryViewCount count={memory.viewCount} className="margo-shelf-tile__pill margo-shelf-tile__views-pill" iconSize={14} />
        {onMemoryChange ? (
          <span
            className={`margo-shelf-tile__pill margo-shelf-tile__heart-pill${memory.viewerResonated ? ' margo-shelf-tile__heart-pill--fill' : ''}`}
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