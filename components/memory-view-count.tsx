'use client'

import { formatMemoryViewCount } from '@/lib/memory/format-view-count'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

function EyeIcon() {
  return (
    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  )
}

export function MemoryViewCount({ count, className = '' }: { count?: number; className?: string }) {
  if (count == null || count < 1) return null
  const label = formatMemoryViewCount(count)
  if (!label) return null
  return (
    <span className={`margo-memory-view-count ${className}`.trim()} style={{ fontFamily: font }}>
      <EyeIcon />
      <span>{label}</span>
    </span>
  )
}