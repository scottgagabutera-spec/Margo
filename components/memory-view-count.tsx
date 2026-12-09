'use client'

import { formatCount } from '@/lib/format-count'
import { MemoryIconEye } from '@/components/memory-ui-icons'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function MemoryViewCount({
  count,
  className = '',
  suffix,
  iconSize = 14,
}: {
  count?: number
  className?: string
  suffix?: string
  iconSize?: number
}) {
  const n = count ?? 0
  const label = formatCount(n)
  return (
    <span
      className={`margo-memory-view-count margo-count-nums ${className}`.trim()}
      style={{ fontFamily: font }}
    >
      <MemoryIconEye size={iconSize} />
      <span>{label}</span>
      {suffix ? <span className="margo-memory-view-count__suffix">{suffix}</span> : null}
    </span>
  )
}