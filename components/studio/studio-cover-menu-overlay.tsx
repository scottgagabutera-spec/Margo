'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { TYPE, UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export type StudioCoverMenuAction = {
  id: string
  label: string
  tone?: 'destructive' | 'default'
  disabled?: boolean
  href?: string
  separatorBefore?: boolean
  onSelect: () => void
}

export function StudioCoverMenuOverlay({
  title,
  rows,
  onClose,
}: {
  title: string
  rows: StudioCoverMenuAction[]
  onClose: () => void
}) {
  return (
    <div
      role="dialog"
      aria-label={`Actions for ${title}`}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 6,
        borderRadius: 16,
        overflow: 'hidden',
        background: 'rgba(7, 6, 10, 0.9)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
      }}
      onClick={onClose}
    >
      <div
        style={{
          padding: '14px 12px 10px',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <p style={{
          fontFamily: 'var(--font-sora), sans-serif',
          fontSize: TYPE.label,
          fontWeight: 700,
          letterSpacing: '0.6px',
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
          margin: '0 0 4px',
        }}>
          Song
        </p>
        <p style={{
          fontFamily: font,
          fontSize: '0.9rem',
          fontWeight: 600,
          color: 'var(--text)',
          margin: 0,
          lineHeight: 1.3,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical' as const,
          overflow: 'hidden',
        }}>
          {title}
        </p>
      </div>
      <MenuRows rows={rows} onClose={onClose} />
    </div>
  )
}

function rowStyle(tone?: 'destructive' | 'default', disabled?: boolean): CSSProperties {
  return {
    width: '100%',
    textAlign: 'left',
    fontFamily: font,
    fontSize: TYPE.secondary,
    fontWeight: 600,
    color: tone === 'destructive' ? 'var(--destructive)' : 'var(--text)',
    background: 'transparent',
    border: 'none',
    padding: '8px 12px',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.45 : 1,
    minHeight: 40,
    lineHeight: 1.25,
  }
}

function MenuRows({
  rows,
  onClose,
}: {
  rows: StudioCoverMenuAction[]
  onClose: () => void
}) {
  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }} onClick={(e) => e.stopPropagation()}>
      {rows.map((row) => (
        <div key={row.id}>
          {row.separatorBefore ? (
            <div style={{ height: 1, margin: '4px 12px', background: 'rgba(255,255,255,0.12)' }} />
          ) : null}
          {row.href && !row.disabled ? (
            <Link href={row.href} style={rowStyle(row.tone, row.disabled)} onClick={() => { row.onSelect(); onClose() }}>
              {row.label}
            </Link>
          ) : (
            <button
              type="button"
              disabled={row.disabled}
              style={rowStyle(row.tone, row.disabled)}
              onClick={() => {
                if (row.disabled) return
                row.onSelect()
                onClose()
              }}
            >
              {row.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}