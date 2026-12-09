'use client'

import { MargoAvatar } from '@/components/margo-avatar'
import { MemoryViewCount } from '@/components/memory-view-count'
import { UI_FONT } from '@/lib/fonts'

const uiFont = UI_FONT

export function MemoryShelfTileMeta({
  variant,
  username,
  avatarUrl,
  viewCount,
}: {
  variant: 'carousel' | 'grid'
  username?: string
  avatarUrl?: string | null
  viewCount?: number
}) {
  if (variant === 'grid' && username) {
    return (
      <p className="margo-shelf-tile__by" style={{ fontFamily: uiFont }}>
        <MargoAvatar size="xs" imageUrl={avatarUrl} username={username} />
        <span className="margo-shelf-tile__by-handle">@{username}</span>
      </p>
    )
  }

  return (
    <p className="margo-shelf-tile__meta margo-shelf-tile__meta--carousel margo-shelf-tile__meta-views-narrow" style={{ fontFamily: uiFont }}>
      <MemoryViewCount count={viewCount} className="margo-shelf-tile__meta-views" />
    </p>
  )
}