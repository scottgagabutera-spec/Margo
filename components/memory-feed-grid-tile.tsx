'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { PlayPauseIcon } from '@/components/play-pause-icon'
import { memoryCaptionTitle, memoryDisplayCaption } from '@/lib/memory/display-caption'
import { memoryGridCoverSource, memoryFeedThumbnailUrl } from '@/lib/memory/feed-thumbnail-url'
import type { MemoryPublic } from '@/lib/memory/types'
import { MemoryResonateButton } from '@/components/memory-resonate-button'
import { MemoryViewCount } from '@/components/memory-view-count'
import { MemoryTileSongChip } from '@/components/memory-tile-song-chip'
import { leaveFeedToMemory } from '@/lib/feed-exit-nav'
import {
  memoryKindBadge,
  memoryPhotoCountLabel,
  memoryVideoDurationLabel,
} from '@/lib/memory/tile-labels'
import {
  reportMemoryGridTileVisibility,
  subscribeMemoryGridVideoPreview,
} from '@/lib/memory/grid-video-preview'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function MemoryFeedGridTile({
  memory: initial,
  videoPreview = false,
}: {
  memory: MemoryPublic
  videoPreview?: boolean
}) {
  const router = useRouter()
  const [memory, setMemory] = useState(initial)
  const artRef = useRef<HTMLSpanElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [previewActive, setPreviewActive] = useState(false)

  useEffect(() => setMemory(initial), [initial])

  const { src, wordsOnly, isVideo } = memoryGridCoverSource(memory)
  const caption = memoryDisplayCaption(memory)
  const title = memoryCaptionTitle(memory)
  const badge = memoryKindBadge(memory)
  const duration = memoryVideoDurationLabel(memory)
  const carousel = memoryPhotoCountLabel(memory)
  const video = memory.photos.find((p) => p.mediaType === 'video')
  const poster = video?.posterUrl || src || memory.coverUrl || ''
  const thumb = src ? memoryFeedThumbnailUrl(src) : ''

  useEffect(() => {
    if (!videoPreview || !video) return
    const el = artRef.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        reportMemoryGridTileVisibility(memory.id, entry?.intersectionRatio ?? 0)
      },
      { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      reportMemoryGridTileVisibility(memory.id, 0)
    }
  }, [memory.id, video, videoPreview])

  useEffect(() => {
    if (!videoPreview || !video) return
    return subscribeMemoryGridVideoPreview((id) => setPreviewActive(id === memory.id))
  }, [memory.id, video, videoPreview])

  useEffect(() => {
    if (!videoPreview || !video) return
    const onHide = () => {
      if (document.hidden) videoRef.current?.pause()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [video, videoPreview])

  useEffect(() => {
    const v = videoRef.current
    if (!v || !videoPreview || !video) return
    if (previewActive) {
      v.muted = true
      void v.play().catch(() => {})
    } else {
      v.pause()
      v.currentTime = 0
    }
  }, [previewActive, video, videoPreview])

  const showInlineVideo = Boolean(videoPreview && video && previewActive)

  return (
    <button
      type="button"
      className="margo-feed-memory-grid-tile margo-mix-press"
      data-margo-memory-tile={memory.id}
      aria-label={caption}
      onClick={() => leaveFeedToMemory(router, memory, 'memories')}
    >
      <span className="margo-feed-memory-grid-tile__art" ref={artRef}>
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
        <span className="margo-feed-memory-grid-tile__song-hit" onClick={(e) => e.stopPropagation()}>
          <MemoryTileSongChip memory={memory} />
        </span>
        {wordsOnly ? (
          <span className="margo-feed-memory-grid-tile__img margo-feed-memory-grid-tile__img--words-only">
            <span className="margo-feed-memory-grid-tile__story-preview" style={{ fontFamily: font }}>
              {title}
            </span>
          </span>
        ) : showInlineVideo ? (
          <video
            ref={videoRef}
            className="margo-feed-memory-grid-tile__img margo-feed-memory-grid-tile__preview-video"
            src={video!.url}
            poster={poster || undefined}
            muted
            loop
            playsInline
            preload="none"
          />
        ) : thumb ? (
          <>
            <Image
              src={thumb}
              alt=""
              width={400}
              height={500}
              className="margo-feed-memory-grid-tile__img"
              loading="lazy"
              sizes="(max-width: 639px) 48vw, 240px"
              unoptimized
            />
            {isVideo ? (
              <span className="margo-feed-memory-grid-tile__play-badge" aria-hidden>
                <PlayPauseIcon playing={false} size={18} color="#fff" />
              </span>
            ) : null}
          </>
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