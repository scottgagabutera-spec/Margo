'use client'

import type { CSSProperties } from 'react'
import type { PromotePlatform } from '@/lib/promote/types'
import { PromotePlatformBrandMark } from '@/components/promote/promote-platform-brand-icons'

export const PROMOTE_PLATFORM_ICON_PLATE_PX = 36

export function PromotePlatformIconPlate({
  platform,
  faded,
  style,
}: {
  platform: PromotePlatform
  faded?: boolean
  style?: CSSProperties
}) {
  return (
    <span
      aria-hidden
      style={{
        width: PROMOTE_PLATFORM_ICON_PLATE_PX,
        height: PROMOTE_PLATFORM_ICON_PLATE_PX,
        borderRadius: 8,
        background: '#1d2340',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        opacity: faded ? 0.85 : 1,
        ...style,
      }}
    >
      <PromotePlatformBrandMark platform={platform} size={22} />
    </span>
  )
}