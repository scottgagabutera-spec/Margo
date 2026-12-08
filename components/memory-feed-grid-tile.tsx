'use client'

import { useEffect, useState } from 'react'
import { AuthorMeta } from '@/components/username-tag'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { PlayPauseIcon } from '@/components/play-pause-icon'
import { memoryCaptionTitle, memoryDisplayCaption } from '@/lib/memory/display-caption'
import { memoryTileKind } from '@/lib/memory/memory-tile-kind'
import { memoryHasVideo } from '@/lib/memory/memory-filter-kind'
import { memoryGridCoverSource } from '@/lib/memory/feed-thumbnail-url'
import type { MemoryPublic } from '@/lib/memory/types'
import { MemoryResonateButton } from '@/components/memory-resonate-button'
import { HeartIcon } from '@/components/heart-icon'
import { leaveFeedTo } from '@/lib/feed-exit-nav'

function tileKindLabel(memory: MemoryPublic): string {
  const video = memory.photos.find((p) => p.mediaType === 'video')
  if (video) {
    const sec = video.durationSec
    if (sec != null && sec > 0) {
      const m = Math.floor(sec / 60)
      const s = Math.floor(sec % 60)
      return `Video ${m}:${String(s).padStart(2, '0')}`
    }
    return 'Video'
  }
  const kind = memoryTileKind(memory)
  if (kind === 'story') return 'Story'
  return 'Photo'
}

export function MemoryFeedGridTile({ memory: initial }: { memory: MemoryPublic }) {
  const router = useRouter()
  const [memory, setMemory] = useState(initial)
  useEffect(() => setMemory(initial), [initial])
  const { src, isVideo, wordsOnly } = memoryGridCoverSource(memory)
  const caption = memoryDisplayCaption(memory)
  const title = memoryCaptionTitle(memory)
  const showVideo = memoryHasVideo(memory)

  return (
    <button
      type="button"
      className="margo-feed-memory-grid-tile margo-mix-press"
      data-margo-memory-tile={memory.id}
      aria-label={caption}
      onClick={() => leaveFeedTo(router, `/memory/${memory.id}`, 'lyrics')}
    >
      <span className="margo-feed-memory-grid-tile__art">
        <span className="margo-memory-kind-chip">{tileKindLabel(memory)}</span>
        <span className="margo-feed-memory-grid-tile__heart-hit" onClick={(e) => e.stopPropagation()}>
          <MemoryResonateButton memory={memory} onMemoryChange={setMemory} overlay />
        </span>
        {wordsOnly ? (
          <span className="margo-feed-memory-grid-tile__img margo-feed-memory-grid-tile__img--words-only">
            <span className="margo-feed-memory-grid-tile__story-title">{title}</span>
          </span>
        ) : src ? (
          <Image
            src={src}
            alt=""
            width={400}
            height={500}
            className="margo-feed-memory-grid-tile__img"
            loading="lazy"
            sizes="(max-width: 639px) 48vw, 320px"
            unoptimized
          />
        ) : (
          <span className="margo-feed-memory-grid-tile__img margo-feed-memory-grid-tile__img--empty" />
        )}
        {!wordsOnly ? (
          <span className="margo-feed-memory-grid-tile__cover-title">{title}</span>
        ) : null}
        {isVideo || showVideo ? (
          <span className="margo-feed-memory-grid-tile__play" aria-hidden>
            <PlayPauseIcon playing={false} size={14} color="#fff" />
          </span>
        ) : null}
      </span>
      <span className="margo-feed-memory-grid-tile__meta">
        <span className="margo-feed-memory-grid-tile__author" onClick={(e) => e.stopPropagation()}>
          <AuthorMeta username={memory.ownerUsername} size="compact" linkProfile />
        </span>
        <span className="margo-feed-memory-grid-tile__stats">
          <HeartIcon filled={memory.viewerResonated} size={14} color="var(--text-muted)" />
          <span className="margo-feed-memory-grid-tile__stat-count">{memory.resonateCount}</span>
        </span>
      </span>
    </button>
  )
}