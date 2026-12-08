'use client'

import type { MemoryPublic } from '@/lib/memory/types'
import { MemoryResonateButton } from '@/components/memory-resonate-button'
import { memoryKindChipLabel } from '@/lib/memory/tile-kind-chip-label'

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

  return (
    <>
      <span className="margo-memory-kind-chip">{chip}</span>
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