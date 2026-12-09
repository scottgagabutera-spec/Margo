'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import type { MemoryPublic } from '@/lib/memory/types'
import { memoryGridCoverSource } from '@/lib/memory/feed-thumbnail-url'
import { memoryWordsOnlyBackground } from '@/lib/memory/words-only-palette'
import { memoryKindBadge } from '@/lib/memory/tile-labels'
import { MemoryShelfTileOverlays } from '@/components/memory-shelf-tile-overlays'
import { MemoryTileSongChip } from '@/components/memory-tile-song-chip'
import {
  reportMemoryGridTileVisibility,
  subscribeMemoryGridVideoPreview,
} from '@/lib/memory/grid-video-preview'
import {
  bindMemoryTileHighlightLoop,
  memoryTileVideoPreviewAllowed,
} from '@/lib/memory/tile-video-preview'
import { LYRIC_FONT } from '@/lib/fonts'

const lyricFont = LYRIC_FONT

export function MemoryShelfTileArt({
  memory,
  thumb,
  onMemoryChange,
  videoPreview = false,
  priority = false,
  imageSizes,
  storyPreviewText,
}: {
  memory: MemoryPublic
  thumb: string
  onMemoryChange?: (m: MemoryPublic) => void
  videoPreview?: boolean
  priority?: boolean
  imageSizes?: string
  storyPreviewText?: string
}) {
  const artRef = useRef<HTMLSpanElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [previewActive, setPreviewActive] = useState(false)
  const [progressPct, setProgressPct] = useState(0)

  const { src, wordsOnly, isVideo } = memoryGridCoverSource(memory)
  const video = memory.photos.find((p) => p.mediaType === 'video')
  const poster = video?.posterUrl || src || memory.coverUrl || ''
  const isStory = memoryKindBadge(memory) === 'Story'
  const previewOk = videoPreview && isVideo && video && memoryTileVideoPreviewAllowed()

  useEffect(() => {
    if (!previewOk) return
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
  }, [memory.id, previewOk])

  useEffect(() => {
    if (!previewOk) return
    return subscribeMemoryGridVideoPreview((id) => setPreviewActive(id === memory.id))
  }, [memory.id, previewOk])

  useEffect(() => {
    if (!previewOk) return
    const onHide = () => videoRef.current?.pause()
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [previewOk])

  useEffect(() => {
    const v = videoRef.current
    if (!v || !previewOk) return
    if (!previewActive) {
      v.pause()
      v.currentTime = 0
      setProgressPct(0)
      return
    }
    v.muted = true
    const unbindLoop = bindMemoryTileHighlightLoop(v)
    const onTime = () => {
      setProgressPct(Math.min(100, ((v.currentTime % 4) / 4) * 100))
    }
    v.addEventListener('timeupdate', onTime)
    void v.play().catch(() => {})
    return () => {
      v.pause()
      v.currentTime = 0
      unbindLoop()
      v.removeEventListener('timeupdate', onTime)
      setProgressPct(0)
    }
  }, [previewActive, previewOk])

  const showInlineVideo = Boolean(previewOk && previewActive)

  return (
    <span
      ref={artRef}
      className="margo-shelf-tile__art"
      style={wordsOnly ? { background: memoryWordsOnlyBackground(memory.id) } : undefined}
    >
      {!wordsOnly && onMemoryChange ? (
        <MemoryShelfTileOverlays memory={memory} onMemoryChange={onMemoryChange} resonateStopPropagation />
      ) : !wordsOnly ? (
        <MemoryShelfTileOverlays memory={memory} resonateStopPropagation />
      ) : null}

      {isStory ? (
        <span className="margo-shelf-tile__song-hit" onClick={(e) => e.stopPropagation()} role="presentation">
          <MemoryTileSongChip memory={memory} tileOverlay />
        </span>
      ) : null}

      {wordsOnly ? (
        <p className="margo-shelf-tile__words-only" style={{ fontFamily: lyricFont }}>
          {storyPreviewText}
        </p>
      ) : showInlineVideo ? (
        <video
          ref={videoRef}
          className="margo-shelf-tile__img margo-shelf-tile__preview-video"
          src={video!.url}
          poster={poster || undefined}
          muted
          playsInline
          preload="none"
        />
      ) : thumb ? (
        <Image
          src={thumb}
          alt=""
          width={400}
          height={500}
          className="margo-shelf-tile__img"
          priority={priority}
          loading={priority ? 'eager' : 'lazy'}
          sizes={imageSizes ?? '(max-width: 767px) 132px, 180px'}
          unoptimized
        />
      ) : (
        <span className="margo-shelf-tile__img margo-shelf-tile__img--empty" aria-hidden />
      )}

      {isVideo && previewActive && previewOk ? (
        <i className="margo-shelf-tile__video-progress" style={{ width: `${progressPct}%` }} aria-hidden />
      ) : null}
    </span>
  )
}