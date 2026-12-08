'use client'

import { MargoAvatar } from '@/components/margo-avatar'
import { MemoryViewCount } from '@/components/memory-view-count'
import { UI_FONT } from '@/lib/fonts'

const uiFont = UI_FONT

/** Grid footer: avatar + display name (never @handle). Carousel: views in meta only on narrow tiles (CSS). */
export function MemoryShelfTileMeta({
  variant,
  displayName,
  avatarUrl,
  username,
  viewCount,
}: {
  variant: 'carousel' | 'grid'
  displayName?: string
  avatarUrl?: string | null
  username?: string
  viewCount?: number
}) {
  if (variant === 'grid') {
    return (
      <p className="margo-shelf-tile__by" style={{ fontFamily: uiFont }}>
        <MargoAvatar size="xs" imageUrl={avatarUrl} username={username} displayName={displayName} />
        <span className="margo-shelf-tile__by-name">{displayName || username}</span>
      </p>
    )
  }

  return (
    <p className="margo-shelf-tile__meta margo-shelf-tile__meta--carousel margo-shelf-tile__meta-views-narrow" style={{ fontFamily: uiFont }}>
      <MemoryViewCount count={viewCount} className="margo-shelf-tile__meta-views" />
    </p>
  )
}