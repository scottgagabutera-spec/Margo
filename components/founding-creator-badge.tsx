'use client'

import { UI_FONT } from '@/lib/fonts'

export function FoundingCreatorBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`margo-founding-creator-badge${compact ? ' margo-founding-creator-badge--compact' : ''}`}
      style={{ fontFamily: UI_FONT }}
    >
      Founding Creator
    </span>
  )
}