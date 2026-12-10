'use client'

import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { centeredStatBlock, metricValueColor } from '@/components/admin/admin-metric-colors'
import { adminStyles as S } from '@/components/admin/admin-shared'

export function AdminStatCard({
  href,
  value,
  label,
  subtitle,
  tone = 'neutral',
  onClick,
}: {
  href?: string
  value: ReactNode
  label: string
  subtitle?: string
  tone?: 'neutral' | 'action' | 'positive'
  onClick?: () => void
}) {
  const inner = (
    <>
      <p
        style={{
          fontFamily: 'var(--font-lora), serif',
          fontSize: '1.65rem',
          color: metricValueColor(tone),
          fontWeight: 700,
          margin: '0 0 8px',
          lineHeight: 1.1,
        }}
      >
        {value}
      </p>
      <p
        style={{
          fontFamily: 'var(--font-lora), serif',
          fontSize: '0.55rem',
          color: 'rgba(255,255,255,0.42)',
          textTransform: 'uppercase',
          letterSpacing: '1px',
          lineHeight: 1.4,
          margin: 0,
        }}
      >
        {label}
      </p>
      {subtitle ? (
        <p
          style={{
            fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
            fontSize: '0.62rem',
            color: 'rgba(255,255,255,0.32)',
            lineHeight: 1.4,
            margin: '8px 0 0',
            maxWidth: 220,
          }}
        >
          {subtitle}
        </p>
      ) : null}
    </>
  )

  const cardStyle: CSSProperties = {
    ...S.card,
    ...centeredStatBlock,
    marginBottom: 0,
    minHeight: 108,
    padding: '18px 14px',
    textDecoration: 'none',
    color: 'inherit',
    cursor: href || onClick ? 'pointer' : 'default',
    transition: 'transform 140ms ease, background 140ms ease',
  }

  if (href) {
    return (
      <Link href={href} prefetch className="admin-pressable" style={cardStyle}>
        {inner}
      </Link>
    )
  }

  return (
    <button
      type="button"
      className="admin-pressable"
      onClick={onClick}
      style={{ ...cardStyle, border: 'none', font: 'inherit', width: '100%' }}
    >
      {inner}
    </button>
  )
}