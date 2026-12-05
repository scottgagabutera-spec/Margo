'use client'

import type { CSSProperties } from 'react'

/** Promote queue + premium playback affordance (SVG only). */
export function SpeakerIcon({
  size = 22,
  active = false,
  muted = false,
  color = 'var(--gold)',
  style,
}: {
  size?: number
  active?: boolean
  muted?: boolean
  color?: string
  style?: CSSProperties
}) {
  const stroke = color
  const fill = muted ? 'transparent' : active ? stroke : 'transparent'
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      style={style}
    >
      <path
        d="M5 9v6h4l5 4V5L9 9H5z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {muted ? (
        <path
          d="M16 9l4 4M20 9l-4 4"
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      ) : (
        <>
          <path
            d="M17 8.5a4.5 4.5 0 0 1 0 7"
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M19.5 6a7.5 7.5 0 0 1 0 12"
            stroke={stroke}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity={active ? 1 : 0.45}
          />
        </>
      )}
    </svg>
  )
}