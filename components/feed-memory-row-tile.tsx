'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { memoryCaptionTitle } from '@/lib/memory/display-caption'
import { memoryGridCoverSource, memoryFeedRowThumbnailUrl } from '@/lib/memory/feed-thumbnail-url'
import { memoryWordsOnlyBackground } from '@/lib/memory/words-only-palette'
import type { MemoryPublic } from '@/lib/memory/types'
import { leaveFeedToMemory } from '@/lib/feed-exit-nav'
import { MemoryResonateButton } from '@/components/memory-resonate-button'
import { MemoryViewCount } from '@/components/memory-view-count'
import { MemoryTileSongChip } from '@/components/memory-tile-song-chip'
import { PlayPauseIcon } from '@/components/play-pause-icon'
import {
  memoryKindBadge,
  memoryPhotoCountLabel,
  memoryVideoDurationLabel,
} from '@/lib/memory/tile-labels'
import { LYRIC_FONT, UI_FONT } from '@/lib/fonts'

const lyricFont = LYRIC_FONT
const uiFont = UI_FONT

export function FeedMemoryRowTile({ memory: initial, priority = false }: { memory: MemoryPublic; priority?: boolean }) {
  const router = useRouter()
  const [memory, setMemory] = useState(initial)
  useEffect(() => setMemory(initial), [initial])

  const title = memoryCaptionTitle(memory)
  const { src, wordsOnly, isVideo } = memoryGridCoverSource(memory)
  const thumb = wordsOnly ? '' : memoryFeedRowThumbnailUrl(src || memory.coverUrl)
  const badge = memoryKindBadge(memory)
  const duration = memoryVideoDurationLabel(memory)
  const carousel = memoryPhotoCountLabel(memory)
  const storyPreview = (memory.story || title).trim()

  return (
    <button
      type="button"
      className="margo-feed-memory-row-tile margo-mix-press"
      aria-label={title}
      onClick={() => leaveFeedToMemory(router, memory, 'lyrics')}
    >
      <span
        className="margo-feed-memory-row-tile__media"
        style={wordsOnly ? { background: memoryWordsOnlyBackground(memory.id) } : undefined}
      >
        <span className="margo-memory-kind-chip">{badge}</span>
        {carousel ? <span className="margo-memory-tile-count-chip">{carousel}</span> : null}
        {duration ? (
          <span className="margo-memory-tile-duration-chip">
            <PlayPauseIcon playing={false} size={10} color="#fff" />
            <span>{duration}</span>
          </span>
        ) : null}
        <span className="margo-feed-memory-row-tile__resonate-hit" onClick={(e) => e.stopPropagation()}>
          <MemoryResonateButton memory={memory} onMemoryChange={setMemory} overlay compact />
        </span>
        <span className="margo-feed-memory-row-tile__song-hit" onClick={(e) => e.stopPropagation()}>
          <MemoryTileSongChip memory={memory} />
        </span>
        {wordsOnly ? (
          <p className="margo-feed-memory-row-tile__story" style={{ fontFamily: lyricFont }}>
            {storyPreview}
          </p>
        ) : thumb ? (
          <Image
            src={thumb}
            alt=""
            width={240}
            height={300}
            className="margo-feed-memory-row-tile__img"
            priority={priority}
            loading={priority ? 'eager' : 'lazy'}
            unoptimized
          />
        ) : (
          <span className="margo-feed-memory-row-tile__placeholder" aria-hidden />
        )}
        {isVideo && !thumb ? (
          <span className="margo-feed-memory-row-tile__play-badge" aria-hidden>
            <PlayPauseIcon playing={false} size={14} color="#fff" />
          </span>
        ) : null}
      </span>
      <p className="margo-feed-memory-row-tile__title" style={{ fontFamily: uiFont }}>
        {title}
      </p>
      <p className="margo-feed-memory-row-tile__meta" style={{ fontFamily: uiFont }}>
        <span className="margo-feed-memory-row-tile__user">@{memory.ownerUsername}</span>
        <MemoryViewCount count={memory.viewCount} />
      </p>
    </button>
  )
}