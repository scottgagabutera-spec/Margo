'use client'

import type { CSSProperties } from 'react'
import { MargoLogo } from '@/components/margo-logo'

export function MargoLogoLoader({
  size = 44,
  label = 'Loading',
  inline = false,
  className = '',
}: {
  size?: number
  label?: string
  inline?: boolean
  className?: string
}) {
  const mark =
    size <= 22 ? 'xs' : size <= 32 ? 'sm' : 'md'
  return (
    <span
      role="status"
      aria-live="polite"
      aria-label={label}
      className={[
        'margo-logo-loader',
        inline ? 'margo-logo-loader--inline' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={
        {
          '--margo-logo-loader-size': `${size}px`,
        } as CSSProperties
      }
    >
      <MargoLogo size={mark} variant="mark" />
    </span>
  )
}