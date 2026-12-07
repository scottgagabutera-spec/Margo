'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { LibraryIcon, MoreIcon } from '@/components/icons'
import { MargoInPlaceMenuOverlay, type MargoInPlaceMenuRow } from '@/components/margo-in-place-menu'
import { UI_FONT } from '@/lib/fonts'

export type CardOverflowItem = {
  id: string
  label: string
  onSelect: () => void
  disabled?: boolean
  tone?: 'destructive'
  separatorBefore?: boolean
  icon?: React.ReactNode
}

const HOST_SELECTORS = '.margo-post-card, .margo-profile-lyric-row, .margo-in-place-menu-host, .margo-resonance-card, .margo-song-tile, .margo-library-row'

export function CardOverflowMenu({
  items,
  ariaLabel = 'More actions',
  icon = 'more',
  label,
  compact = false,
  corner = false,
  open: openProp,
  onOpenChange,
}: {
  items: CardOverflowItem[]
  ariaLabel?: string
  icon?: 'more' | 'library'
  align?: 'left' | 'right'
  label?: string
  compact?: boolean
  corner?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [openUncontrolled, setOpenUncontrolled] = useState(false)
  const open = openProp ?? openUncontrolled
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next)
    else setOpenUncontrolled(next)
  }
  const [hostEl, setHostEl] = useState<HTMLElement | null>(null)
  void compact
  void corner

  useEffect(() => {
    if (!open) {
      setHostEl(null)
      return
    }
    const host = triggerRef.current?.closest(HOST_SELECTORS)
    if (host instanceof HTMLElement) {
      host.classList.add('margo-in-place-menu-host--active')
      setHostEl(host)
    }
    return () => {
      if (host instanceof HTMLElement) host.classList.remove('margo-in-place-menu-host--active')
    }
  }, [open])

  if (items.length === 0) return null

  const TriggerIcon = icon === 'library' ? LibraryIcon : MoreIcon
  const isPill = !!label
  const touchSize = corner ? 'var(--margo-touch-min)' : 'var(--margo-btn-touch)'

  const rows: MargoInPlaceMenuRow[] = items.map((item) => ({
    id: item.id,
    label: item.label,
    disabled: item.disabled,
    tone: item.tone === 'destructive' ? 'destructive' : 'default',
    separatorBefore: item.separatorBefore,
    icon: item.icon,
    onSelect: item.onSelect,
  }))

  const overlay = open && hostEl
    ? createPortal(
        <MargoInPlaceMenuOverlay
          rows={rows}
          open={open}
          onOpenChange={setOpen}
          ariaLabel={ariaLabel}
        />,
        hostEl,
      )
    : null

  return (
    <>
      <div
        style={{ position: 'relative', flexShrink: 0, zIndex: open ? 13 : undefined }}
        onClick={(e) => { e.preventDefault(); e.stopPropagation() }}
      >
        <button
          ref={triggerRef}
          type="button"
          aria-label={ariaLabel}
          aria-expanded={open}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setOpen(!open)
          }}
          className={
            isPill
              ? undefined
              : corner
                ? 'margo-card-corner-menu__btn'
                : 'margo-btn margo-btn--icon'
          }
          style={{
            width: isPill ? 'auto' : touchSize,
            height: touchSize,
            minWidth: isPill ? undefined : touchSize,
            minHeight: touchSize,
            padding: isPill ? '0 14px' : corner ? undefined : 0,
            borderRadius: isPill ? '50px' : '50%',
            border: '1px solid var(--border-hi)',
            background: open ? 'var(--gold-faint)' : 'var(--margo-bar)',
            color: open ? 'var(--gold)' : 'var(--text-secondary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: isPill ? '5px' : 0,
            boxSizing: 'border-box',
            fontFamily: UI_FONT,
            fontSize: isPill ? '0.75rem' : undefined,
            fontWeight: isPill ? 500 : undefined,
          }}
        >
          <TriggerIcon size={16} color="currentColor" />
          {label ? <span>{label}</span> : null}
        </button>
      </div>
      {overlay}
    </>
  )
}