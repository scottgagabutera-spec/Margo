'use client'

import type { MemoryPublic } from '@/lib/memory/types'
import { MemoryResonateButton } from '@/components/memory-resonate-button'
import { MemoryViewCount } from '@/components/memory-view-count'
import { PlayPauseIcon } from '@/components/play-pause-icon'
import {
  memoryKindBadge,
  memoryPhotoCountLabel,
  memoryVideoDurationLabel,
} from '@/lib/memory/tile-labels'

export function MemoryShelfTileOverlays({
  memory,
  onMemoryChange,
  resonateStopPropagation = false,
}: {
  memory: MemoryPublic
  onMemoryChange?: (m: MemoryPublic) => void
  resonateStopPropagation?: boolean
}) {
  const badge = memoryKindBadge(memory)
  const duration = memoryVideoDurationLabel(memory)
  const carousel = memoryPhotoCountLabel(memory)

  return (
    <>
      <span className="margo-memory-kind-chip">{badge}</span>
      <span className="margo-memory-view-count margo-memory-view-count--overlay">
        <MemoryViewCount count={memory.viewCount} />
      </span>
      {carousel ? <span className="margo-memory-tile-count-chip">{carousel}</span> : null}
      {duration ? (
        <span className="margo-memory-tile-duration-chip">
          <PlayPauseIcon playing={false} size={10} color="#fff" />
          <span>{duration}</span>
        </span>
      ) : null}
      {onMemoryChange ? (
        <span
          className="margo-shelf-tile__resonate-hit"
          onClick={resonateStopPropagation ? (e) => e.stopPropagation() : undefined}
          onKeyDown={resonateStopPropagation ? (e) => e.stopPropagation() : undefined}
          role="presentation"
        >
          <MemoryResonateButton memory={memory} onMemoryChange={onMemoryChange} overlay compact />
        </span>
      ) : null}
    </>
  )
}