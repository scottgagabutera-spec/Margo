'use client'

import { useRouter } from 'next/navigation'
import { leaveFeedToMemory } from '@/lib/feed-exit-nav'
import type { MemoryPublic } from '@/lib/memory/types'
import { memoryCaptionTitle } from '@/lib/memory/display-caption'
import {
  MemoryShelfCarouselTileBody,
  MemoryShelfCarouselTileButton,
} from '@/components/memory-shelf-carousel-tile'

export function FeedMemoryRowTile({ memory, priority = false }: { memory: MemoryPublic; priority?: boolean }) {
  const router = useRouter()
  const title = memoryCaptionTitle(memory)

  return (
    <MemoryShelfCarouselTileButton
      className="margo-shelf-carousel-tile margo-feed-memory-row-tile margo-mix-press"
      ariaLabel={title}
      onClick={() => leaveFeedToMemory(router, memory, 'lyrics')}
    >
      <MemoryShelfCarouselTileBody memory={memory} priority={priority} videoPreview thumbVariant="feedRow" />
    </MemoryShelfCarouselTileButton>
  )
}