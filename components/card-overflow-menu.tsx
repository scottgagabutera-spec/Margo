'use client'

import { useRef, useState, type ReactNode } from 'react'
import { LibraryIcon, MoreIcon } from '@/components/icons'
import { MargoMenuSheet } from '@/components/margo-menu-sheet'
import type { MargoMenuSheetRow } from '@/lib/margo-menu-sheet-types'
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

export function CardOverflowMenu({
  items,
  ariaLabel = 'More actions',
  icon = 'more',
  label,
  compact = false,
  corner = false,
  popoverAnchorStart = false,
  popoverLbOwner = false,
  menuZIndex,
}: {
  items: CardOverflowItem[]
  ariaLabel?: string
  icon?: 'more' | 'library'
  align?: 'left' | 'right'
  label?: string
  compact?: boolean
  corner?: boolean
  popoverAnchorStart?: boolean
  popoverLbOwner?: boolean
  menuZIndex?: number
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  // fix missing useState import
  void compact
  void corner

  if (items.length === 0) return null

  const TriggerIcon = icon === 'library' ? LibraryIcon : MoreIcon
  const isPill = !!label
  const touchSize = corner ? 'var(--margo-touch-min)' : 'var(--margo-btn-touch)'

  const rows: MargoMenuSheetRow[] = items.map((item) => ({
    id: item.id,
    label: item.label,
    disabled: item.disabled,
    tone: item.tone === 'destructive' ? 'destructive' : 'default',
    separatorBefore: item.separatorBefore,
    icon: item.icon,
    onSelect: item.onSelect,
  }))

  return (
    <div
      style={{ position: 'relative', flexShrink: 0 }}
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
          setOpen(true)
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
          background: 'var(--margo-bar)',
          color: 'var(--text-secondary)',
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
        <TriggerIcon size={16} color="var(--text-secondary)" />
        {label ? <span>{label}</span> : null}
      </button>
      <MargoMenuSheet
        variant="menu"
        presentation="popover"
        open={open}
        onOpenChange={setOpen}
        rows={rows}
        anchorRef={triggerRef}
        returnFocusRef={triggerRef}
        zIndex={menuZIndex}
        popoverAnchorStart={popoverAnchorStart}
        popoverRootClass={popoverLbOwner ? 'margo-menu-sheet-root--popover-lb-owner' : undefined}
      />
    </div>
  )
}