'use client'

export function MargoInlineSpinner({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      className={`margo-inline-spinner ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden
    />
  )
}