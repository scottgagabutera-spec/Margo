'use client'

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import type {
  MargoMenuSheetProps,
  MargoMenuSheetRow,
} from '@/lib/margo-menu-sheet-types'

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

function trapFocus(container: HTMLElement, e: KeyboardEvent) {
  if (e.key !== 'Tab') return
  const nodes = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.hasAttribute('disabled') && el.tabIndex !== -1,
  )
  if (nodes.length === 0) return
  const first = nodes[0]
  const last = nodes[nodes.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

function MenuRow({ row, onDone }: { row: MargoMenuSheetRow; onDone: () => void }) {
  const destructive = row.tone === 'destructive'
  const className = [
    'margo-menu-sheet__row',
    destructive ? 'margo-menu-sheet__row--destructive' : '',
  ]
    .filter(Boolean)
    .join(' ')
  const inner = (
    <>
      {row.icon ? <span className="margo-menu-sheet__row-icon" aria-hidden>{row.icon}</span> : null}
      <span className="margo-menu-sheet__row-label">{row.label}</span>
    </>
  )
  if (row.href && !row.disabled) {
    return (
      <Link href={row.href} className={className} role="menuitem" onClick={() => { onDone(); row.onSelect() }}>
        {inner}
      </Link>
    )
  }
  return (
    <button
      type="button"
      role="menuitem"
      className={className}
      disabled={row.disabled}
      onClick={() => {
        if (row.disabled) return
        row.onSelect()
        onDone()
      }}
    >
      {inner}
    </button>
  )
}

export function MargoMenuSheet(props: MargoMenuSheetProps) {
  const {
    open,
    onOpenChange,
    zIndex = 260,
    returnFocusRef,
  } = props
  const [mounted, setMounted] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const dragY = useRef(0)
  const titleId = useId()

  const close = useCallback(() => {
    onOpenChange(false)
    returnFocusRef?.current?.focus({ preventScroll: true })
  }, [onOpenChange, returnFocusRef])

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      const panel = panelRef.current
      if (panel) trapFocus(panel, e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  useEffect(() => {
    if (!open) return
    const first = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)
    first?.focus()
  }, [open])

  if (!open || !mounted) return null

  const isConfirm = props.variant === 'confirm'

  return createPortal(
    <div className="margo-menu-sheet-root" style={{ zIndex }}>
      <button type="button" className="margo-menu-sheet__scrim" aria-label="Dismiss" onClick={close} />
      <div className="margo-menu-sheet__frame">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="margo-menu-sheet__panel"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="margo-menu-sheet__handle"
            aria-hidden
            onPointerDown={(e) => { dragY.current = e.clientY }}
            onPointerUp={(e) => {
              if (e.clientY - dragY.current > 48) close()
            }}
          />
          {isConfirm ? (
            <>
              <p id={titleId} className="margo-menu-sheet__title">{props.title}</p>
              {props.message ? <p className="margo-menu-sheet__message">{props.message}</p> : null}
              <div className="margo-menu-sheet__confirm-actions">
                <button
                  type="button"
                  className="margo-menu-sheet__confirm-primary"
                  disabled={props.primaryBusy}
                  onClick={() => { void props.onPrimary() }}
                >
                  {props.primaryLabel}
                </button>
                <button
                  type="button"
                  className="margo-menu-sheet__confirm-secondary"
                  disabled={props.primaryBusy}
                  onClick={close}
                >
                  {props.secondaryLabel ?? 'Not now'}
                </button>
              </div>
            </>
          ) : (
            <>
              {props.title || props.message ? (
                <div className="margo-menu-sheet__head">
                  {props.title ? <p id={titleId} className="margo-menu-sheet__title">{props.title}</p> : null}
                  {props.message ? <div className="margo-menu-sheet__message">{props.message}</div> : null}
                </div>
              ) : (
                <p id={titleId} className="margo-sr-only">Menu</p>
              )}
              <div role="menu" className="margo-menu-sheet__rows">
                {props.rows.map((row) => (
                  <MenuRow key={row.id} row={row} onDone={close} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** @deprecated Use MargoMenuSheet — keeps action sheet call sites working during migration. */
export function menuSheetFromLegacyActions(
  actions: Array<{
    id: string
    label: string
    tone?: 'default' | 'destructive' | 'cancel'
    disabled?: boolean
    onSelect: () => void
  }>,
): MargoMenuSheetRow[] {
  return actions
    .filter((a) => a.tone !== 'cancel')
    .map((a) => ({
      id: a.id,
      label: a.label,
      disabled: a.disabled,
      tone: a.tone === 'destructive' ? 'destructive' : 'default',
      onSelect: a.onSelect,
    }))
}