'use client'

import { MargoAvatar } from '@/components/margo-avatar'
import { formatCount } from '@/lib/format-count'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function MargoAvatarStack({
  imageUrls,
  totalCount,
  maxVisible = 3,
  displayNameFallback = 'Member',
  className = '',
}: {
  imageUrls: string[]
  totalCount: number
  maxVisible?: number
  displayNameFallback?: string
  className?: string
}) {
  const shown = imageUrls.filter(Boolean).slice(0, maxVisible)
  const overflow = Math.max(0, totalCount - shown.length)

  return (
    <span className={`margo-avatar-stack ${className}`.trim()} aria-hidden>
      {shown.map((url, i) => (
        <MargoAvatar key={`${url}-${i}`} size="xs" imageUrl={url} displayName={displayNameFallback} />
      ))}
      {overflow > 0 ? (
        <span className="margo-avatar-stack__more" style={{ fontFamily: font }}>
          +{formatCount(overflow)}
        </span>
      ) : null}
    </span>
  )
}