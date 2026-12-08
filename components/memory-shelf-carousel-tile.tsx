'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { memoryCaptionTitle } from '@/lib/memory/display-caption'
import { memoryGridCoverSource, memoryFeedRowThumbnailUrl, memoryProfileTileThumbnailUrl } from '@/lib/memory/feed-thumbnail-url'
import type { MemoryPublic } from '@/lib/memory/types'
import { MemoryShelfTileArt } from '@/components/memory-shelf-tile-art'
import { MemoryShelfTileMeta } from '@/components/memory-shelf-tile-meta'
import { UI_FONT } from '@/lib/fonts'

const uiFont = UI_FONT

type CarouselTileProps = {
  memory: MemoryPublic
  priority?: boolean
  videoPreview?: boolean
  thumbVariant?: 'feedRow' | 'profile'
  className?: string
  onMemoryChange?: (m: MemoryPublic) => void
}

function useCarouselThumb(memory: MemoryPublic, variant: 'feedRow' | 'profile') {
  const { src, wordsOnly } = memoryGridCoverSource(memory)
  if (wordsOnly) return ''
  const base = src || memory.coverUrl || ''
  return variant === 'profile' ? memoryProfileTileThumbnailUrl(base) : memoryFeedRowThumbnailUrl(base)
}

export function MemoryShelfCarouselTileLink({
  href,
  ariaLabel,
  children,
  className,
  onClick,
}: {
  href: string
  ariaLabel: string
  children: React.ReactNode
  className: string
  onClick?: (e: React.MouseEvent) => void
}) {
  return (
    <Link href={href} className={className} aria-label={ariaLabel} onClick={onClick}>
      {children}
    </Link>
  )
}

export function MemoryShelfCarouselTileButton({
  ariaLabel,
  children,
  className,
  onClick,
}: {
  ariaLabel: string
  children: React.ReactNode
  className: string
  onClick: () => void
}) {
  return (
    <button type="button" className={className} aria-label={ariaLabel} onClick={onClick}>
      {children}
    </button>
  )
}

export function MemoryShelfCarouselTileBody({
  memory: initial,
  priority,
  videoPreview = true,
  thumbVariant = 'feedRow',
  onMemoryChange: onMemoryChangeProp,
}: CarouselTileProps) {
  const [memory, setMemory] = useState(initial)
  useEffect(() => setMemory(initial), [initial])
  const onMemoryChange = onMemoryChangeProp ?? setMemory

  const title = memoryCaptionTitle(memory)
  const thumb = useCarouselThumb(memory, thumbVariant)
  const storyPreview = (memory.story || title).trim()

  return (
    <>
      <MemoryShelfTileArt
        memory={memory}
        thumb={thumb}
        onMemoryChange={onMemoryChange}
        videoPreview={videoPreview}
        priority={priority}
        storyPreviewText={storyPreview}
      />
      <p className="margo-shelf-carousel-tile__title" style={{ fontFamily: uiFont }}>
        {title}
      </p>
      <MemoryShelfTileMeta variant="carousel" viewCount={memory.viewCount} />
    </>
  )
}