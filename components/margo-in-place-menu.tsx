'use client'

import { useEffect, useId, type CSSProperties, type ReactNode } from 'react'
import { TYPE, UI_FONT } from '@/lib/fonts'

export type MargoInPlaceMenuRow = {
  id: string
  label: string
  disabled?: boolean
  tone?: 'destructive' | 'default'
  separatorBefore?: boolean
  icon?: ReactNode
  onSelect: () => void
}

export function MargoInPlaceMenuOverlay({
  title,
  rows,
  open,
  onOpenChange,
  ariaLabel,
}: {
  title?: string
  rows: MargoInPlaceMenuRow[]
  open: boolean
  onOpenChange: (open: boolean) => void
  ariaLabel?: string
}) {
  const labelId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  useEffect(() => {
    if (!open) return
    const close = () => onOpenChange(false)
    window.addEventListener('scroll', close, true)
    return () => window.removeEventListener('scroll', close, true)
  }, [open, onOpenChange])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal
      aria-labelledby={title ? labelId : undefined}
      aria-label={title ? undefined : ariaLabel ?? 'Actions'}
      className="margo-in-place-menu"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 12,
        borderRadius: 'inherit',
        overflow: 'hidden',
        background: 'rgba(7, 6, 10, 0.92)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
      }}
      onClick={() => onOpenChange(false)}
    >
      {title ? (
        <div
          id={labelId}
          style={{
            padding: '12px 12px 8px',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            fontFamily: UI_FONT,
            fontSize: TYPE.secondary,
            fontWeight: 600,
            color: 'var(--text-muted)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {title}
        </div>
      ) : null}
      <InPlaceMenuRows rows={rows} onClose={() => onOpenChange(false)} />
    </div>
  )
}

function rowStyle(tone?: 'destructive' | 'default', disabled?: boolean): CSSProperties {
  return {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    textAlign: 'left',
    fontFamily: UI_FONT,
    fontSize: 'var(--margo-menu-label, 0.875rem)',
    fontWeight: 600,
    color: tone === 'destructive' ? 'var(--destructive)' : 'var(--text)',
    background: 'transparent',
    border: 'none',
    padding: '0 12px',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.45 : 1,
    minHeight: 'var(--margo-menu-row-h, 44px)',
    lineHeight: 1.25,
    boxSizing: 'border-box',
  }
}

function InPlaceMenuRows({
  rows,
  onClose,
}: {
  rows: MargoInPlaceMenuRow[]
  onClose: () => void
}) {
  return (
    <div
      style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}
      onClick={(e) => e.stopPropagation()}
    >
      {rows.map((row) => (
        <div key={row.id}>
          {row.separatorBefore ? (
            <div style={{ height: 1, margin: '4px 12px', background: 'rgba(255,255,255,0.12)' }} />
          ) : null}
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
            {row.icon ? <span style={{ display: 'flex', flexShrink: 0 }}>{row.icon}</span> : null}
            <span>{row.label}</span>
          </button>
        </div>
      ))}
    </div>
  )
}