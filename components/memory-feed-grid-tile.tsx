'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { PlayPauseIcon } from '@/components/play-pause-icon'
import { memoryCaptionTitle, memoryDisplayCaption } from '@/lib/memory/display-caption'
import { memoryGridCoverSource } from '@/lib/memory/feed-thumbnail-url'
import type { MemoryPublic } from '@/lib/memory/types'
import { MemoryResonateButton } from '@/components/memory-resonate-button'
import { MemoryViewCount } from '@/components/memory-view-count'
import { leaveFeedToMemory } from '@/lib/feed-exit-nav'
import {
  memoryKindBadge,
  memoryPhotoCountLabel,
  memoryVideoDurationLabel,
} from '@/lib/memory/tile-labels'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

type MemoryTile = MemoryPublic & { viewCount?: number }

export function MemoryFeedGridTile({ memory: initial }: { memory: MemoryTile }) {
  const router = useRouter()
  const [memory, setMemory] = useState(initial)
  useEffect(() => setMemory(initial), [initial])
  const { src, wordsOnly } = memoryGridCoverSource(memory)
  const caption = memoryDisplayCaption(memory)
  const title = memoryCaptionTitle(memory)
  const badge = memoryKindBadge(memory)
  const duration = memoryVideoDurationLabel(memory)
  const carousel = memoryPhotoCountLabel(memory)

  return (
    <button
      type="button"
      className="margo-feed-memory-grid-tile margo-mix-press"
      data-margo-memory-tile={memory.id}
      aria-label={caption}
      onClick={() => leaveFeedToMemory(router, memory, 'memories')}
    >
      <span className="margo-feed-memory-grid-tile__art">
        <span className="margo-memory-kind-chip">{badge}</span>
        {carousel ? <span className="margo-memory-tile-count-chip">{carousel}</span> : null}
        {duration ? (
          <span className="margo-memory-tile-duration-chip">
            <PlayPauseIcon playing={false} size={10} color="#fff" />
            <span>{duration}</span>
          </span>
        ) : null}
        <span className="margo-feed-memory-grid-tile__resonate-hit" onClick={(e) => e.stopPropagation()}>
          <MemoryResonateButton memory={memory} onMemoryChange={setMemory} overlay compact />
        </span>
        {wordsOnly ? (
          <span className="margo-feed-memory-grid-tile__img margo-feed-memory-grid-tile__img--words-only">
            <span className="margo-feed-memory-grid-tile__story-preview" style={{ fontFamily: font }}>
              {title}
            </span>
          </span>
        ) : src ? (
          <Image
            src={src}
            alt=""
            width={400}
            height={500}
            className="margo-feed-memory-grid-tile__img"
            loading="lazy"
            sizes="(max-width: 639px) 48vw, 240px"
            unoptimized
          />
        ) : (
          <span className="margo-feed-memory-grid-tile__img margo-feed-memory-grid-tile__img--empty" />
        )}
      </span>
      <span className="margo-feed-memory-grid-tile__title" style={{ fontFamily: font }}>
        {title}
      </span>
      <span className="margo-feed-memory-grid-tile__meta" style={{ fontFamily: font }}>
        <span className="margo-feed-memory-grid-tile__user">@{memory.ownerUsername}</span>
        <MemoryViewCount count={memory.viewCount} />
      </span>
    </button>
  )
}