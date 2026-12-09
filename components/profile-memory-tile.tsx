'use client'

import Link from 'next/link'
import { PlusIcon } from '@/components/icons'
import { useEffect, useState } from 'react'
import { memoryCaptionTitle, memoryDisplayCaption } from '@/lib/memory/display-caption'
import { memoryGridCoverSource, memoryProfileTileThumbnailUrl } from '@/lib/memory/feed-thumbnail-url'
import type { MemoryPublic } from '@/lib/memory/types'
import { memoryWordsOnlyBackground, memoryWordsOnlySampleColor } from '@/lib/memory/words-only-palette'
import { MemoryTileTitle } from '@/components/memory-tile-title'
import { formatMemoryDisplayDate } from '@/lib/memory/date-label'
import {
  MemoryShelfCarouselTileBody,
  MemoryShelfCarouselTileLink,
} from '@/components/memory-shelf-carousel-tile'
export function ProfileMemoryMoreTile({ href, label }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      className="margo-profile-memory-tile margo-profile-memory-tile--more"
      aria-label={label ?? 'More memories'}
    >
      <span className="margo-profile-memory-tile__more-label">{label ?? 'More'}</span>
    </Link>
  )
}

export function ProfileMemoryAddTile({ labeled, compactStrip }: { labeled?: boolean; compactStrip?: boolean }) {
  return (
    <Link
      href="/memories/new"
      className={[
        'margo-profile-memory-tile',
        'margo-profile-memory-tile--add',
        labeled && compactStrip ? 'margo-profile-memory-tile--add-compact' : '',
        labeled && !compactStrip ? 'margo-profile-memory-tile--add-cta' : '',
      ].filter(Boolean).join(' ')}
      aria-label="Add a memory"
    >
      <span className="margo-profile-memory-tile__plus" aria-hidden>
        <PlusIcon size={compactStrip ? 18 : 22} color="var(--gold)" />
      </span>
      {labeled ? <span className="margo-profile-memory-tile__add-label">Add a memory</span> : null}
    </Link>
  )
}

export function ProfileMemoryTile({
  memory: initial,
  priority = false,
}: {
  memory: MemoryPublic
  priority?: boolean
}) {
  const [memory, setMemory] = useState(initial)
  useEffect(() => setMemory(initial), [initial])

  const label = memoryDisplayCaption(memory)
  const { wordsOnly } = memoryGridCoverSource(memory)
  const wordsTitle = memoryCaptionTitle(memory)
  const dateChip = formatMemoryDisplayDate({
    dateGranularity: memory.dateGranularity,
    dateStart: memory.dateStart,
    dateEnd: memory.dateEnd,
    showDatePublicly: memory.showDatePublicly,
    createdAt: memory.createdAt,
    songCount: memory.songCount,
    photoCount: memory.photos.length,
  })

  if (wordsOnly) {
    return (
      <Link
        href={`/memory/${memory.id}`}
        className="margo-profile-memory-tile margo-profile-memory-tile--captioned margo-profile-memory-tile--words-only"
        aria-label={label}
        style={{ background: memoryWordsOnlyBackground(memory.id) }}
      >
        <span className="margo-profile-memory-tile__words-only-title">
          <MemoryTileTitle
            text={wordsTitle}
            variant="words"
            sampleBg={memoryWordsOnlySampleColor(memory.id)}
            useLora
            maxPx={13}
            minPx={11}
          />
          {dateChip ? (
            <span className="margo-memory-cover-caption__date margo-memory-cover-caption__date--words">{dateChip}</span>
          ) : null}
        </span>
      </Link>
    )
  }

  return (
    <MemoryShelfCarouselTileLink
      href={`/memory/${memory.id}`}
      className="margo-shelf-carousel-tile margo-profile-memory-tile margo-profile-memory-tile--shelf"
      ariaLabel={label}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('.margo-shelf-tile__heart-pill')) {
          e.preventDefault()
        }
      }}
    >
      <MemoryShelfCarouselTileBody
        memory={memory}
        priority={priority}
        videoPreview
        thumbVariant="profile"
        onMemoryChange={setMemory}
      />
    </MemoryShelfCarouselTileLink>
  )
}