'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { memoryCaptionTitle, memoryDisplayCaption } from '@/lib/memory/display-caption'
import { memoryGridCoverSource, memoryFeedThumbnailUrl } from '@/lib/memory/feed-thumbnail-url'
import type { MemoryPublic } from '@/lib/memory/types'
import { MemoryShelfTileArt } from '@/components/memory-shelf-tile-art'
import { MemoryShelfTileMeta } from '@/components/memory-shelf-tile-meta'
import { leaveFeedToMemory } from '@/lib/feed-exit-nav'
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
  useEffect(() => setMemory(initial), [initial])

  const { src, wordsOnly } = memoryGridCoverSource(memory)
  const caption = memoryDisplayCaption(memory)
  const title = memoryCaptionTitle(memory)
  const thumb = src ? memoryFeedThumbnailUrl(src) : ''
  const storyPreview = (memory.story || title).trim()

  return (
    <button
      type="button"
      className="margo-shelf-grid-tile margo-feed-memory-grid-tile margo-mix-press"
      data-margo-memory-tile={memory.id}
      aria-label={caption}
      onClick={() => leaveFeedToMemory(router, memory, 'memories')}
    >
      <MemoryShelfTileArt
        memory={memory}
        thumb={thumb}
        onMemoryChange={setMemory}
        videoPreview={videoPreview}
        imageSizes="(max-width: 639px) 48vw, 240px"
        storyPreviewText={storyPreview}
      />
      <p className="margo-shelf-grid-tile__title" style={{ fontFamily: font }}>
        {wordsOnly ? title : title}
      </p>
      <MemoryShelfTileMeta
        variant="grid"
        displayName={memory.ownerDisplayName}
        avatarUrl={memory.ownerAvatarUrl}
        username={memory.ownerUsername}
        viewCount={memory.viewCount}
      />
    </button>
  )
}