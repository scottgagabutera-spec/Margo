'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { AdminNavIcon } from '@/components/admin/admin-section-icons'
import { adminBadgeStyle } from '@/components/admin/admin-metric-colors'
import type { AdminNavBadge } from '@/components/admin/admin-nav'

export function AdminLauncherRow({
  href,
  label,
  purpose,
  iconKey,
  badge,
}: {
  href: string
  label: string
  purpose: string
  iconKey: string
  badge: AdminNavBadge
}) {
  const pillStyle =
    badge?.kind === 'pill' ? adminBadgeStyle('action', badge.value) : null
  const caption = badge?.kind === 'caption' ? badge.text : null

  const card: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    padding: '14px 14px',
    marginBottom: 10,
    background: 'rgba(255,255,255,0.02)',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: 14,
    textDecoration: 'none',
    color: 'inherit',
    transition: 'transform 140ms ease, background 140ms ease',
  }

  return (
    <Link href={href} prefetch className="admin-pressable" style={card}>
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 10,
          border: '1px solid rgba(232,197,71,0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <AdminNavIcon id={iconKey} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{
          fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
          fontSize: '0.9rem',
          fontWeight: 600,
          color: 'var(--text)',
          margin: '0 0 4px',
        }}>
          {label}
        </p>
        <p style={{
          fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
          fontSize: '0.72rem',
          color: 'rgba(255,255,255,0.4)',
          margin: 0,
          lineHeight: 1.4,
        }}>
          {purpose}
        </p>
      </div>
      {pillStyle && badge?.kind === 'pill' ? <span style={pillStyle}>{badge.value}</span> : null}
      {caption ? (
        <span style={{
          flexShrink: 0,
          fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
          fontSize: '0.72rem',
          color: 'rgba(255,255,255,0.4)',
        }}>
          {caption}
        </span>
      ) : null}
    </Link>
  )
}