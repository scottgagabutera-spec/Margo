'use client'

import type { ReactNode } from 'react'
import { UI_FONT } from '@/lib/fonts'

export type MargoItemActionStripItem = {
  id: string
  label: string
  disabled?: boolean
  tone?: 'destructive' | 'default'
  icon?: ReactNode
  onSelect: () => void
}

export function MargoItemActionStrip({
  items,
  open,
  ariaLabel = 'Actions',
  onClose,
}: {
  items: MargoItemActionStripItem[]
  open: boolean
  ariaLabel?: string
  onClose: () => void
}) {
  if (items.length === 0) return null

  const cols = items.length <= 2 ? items.length : items.length === 3 ? 3 : 2

  return (
    <div
      className={`margo-item-action-strip${open ? ' margo-item-action-strip--open' : ''}`}
      aria-hidden={!open}
    >
      <div className="margo-item-action-strip__collapse">
        <div
          className="margo-item-action-strip__inner"
          role="menu"
          aria-label={ariaLabel}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="margo-item-action-strip__grid"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {items.map((item) => {
              const destructive = item.tone === 'destructive'
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  className={
                    destructive
                      ? 'margo-item-action-strip__btn margo-item-action-strip__btn--destructive'
                      : 'margo-item-action-strip__btn'
                  }
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    if (item.disabled) return
                    item.onSelect()
                    onClose()
                  }}
                >
                  {item.icon ? (
                    <span className="margo-item-action-strip__icon" aria-hidden>
                      {item.icon}
                    </span>
                  ) : null}
                  <span style={{ fontFamily: UI_FONT }}>{item.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}