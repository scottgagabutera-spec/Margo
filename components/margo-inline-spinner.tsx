'use client'

import { MargoLogoLoader } from '@/components/margo-logo-loader'

export function MargoInlineSpinner({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <MargoLogoLoader
      size={size}
      inline
      label="Loading"
      className={className}
    />
  )
}