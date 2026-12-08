'use client'

import { MemoryViewCount } from '@/components/memory-view-count'
import { UI_FONT } from '@/lib/fonts'

const uiFont = UI_FONT

export function MemoryShelfTileMeta({
  variant,
  username,
  viewCount,
}: {
  variant: 'carousel' | 'grid'
  username?: string
  viewCount?: number
}) {
  return (
    <p
      className={`margo-shelf-tile__meta margo-shelf-tile__meta--${variant}`}
      style={{ fontFamily: uiFont }}
    >
      {variant === 'grid' && username ? (
        <span className="margo-shelf-tile__meta-user">@{username}</span>
      ) : null}
      <MemoryViewCount count={viewCount} className="margo-shelf-tile__meta-views" />
    </p>
  )
}