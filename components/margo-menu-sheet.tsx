'use client'

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import type {
  MargoMenuSheetProps,
  MargoMenuSheetRow,
} from '@/lib/margo-menu-sheet-types'
import { computeMargoPopoverPosition } from '@/lib/margo-popover-position'
import { MargoInlineSpinner } from '@/components/margo-inline-spinner'

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
const POPOVER_WIDTH_DEFAULT = 220
const POPOVER_WIDTH_COMPACT = 172
const POPOVER_ROW_H = 40
const POPOVER_ROW_H_COMPACT = 34
/** Studio grid: cap menu height so the popover stays on one cover. */
const POPOVER_MAX_HEIGHT_COMPACT = 196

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
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number; width: number } | null>(null)

  const isConfirm = props.variant === 'confirm'
  const presentation = isConfirm
    ? 'confirm'
    : (props.presentation ?? 'sheet')

  const confirmBusy = isConfirm && props.primaryBusy

  const close = useCallback(() => {
    if (confirmBusy) return
    onOpenChange(false)
    returnFocusRef?.current?.focus({ preventScroll: true })
  }, [onOpenChange, returnFocusRef, confirmBusy])

  useEffect(() => setMounted(true), [])

  useLayoutEffect(() => {
    if (!open || presentation !== 'popover' || props.variant !== 'menu') {
      setPopoverPos(null)
      return
    }
    const anchor = props.anchorRef?.current
    if (!anchor) return
    const rect = anchor.getBoundingClientRect()
    const head = props.title || props.message ? 36 : 0
    const compact = props.popoverCompact === true
    const rowH = compact ? POPOVER_ROW_H_COMPACT : POPOVER_ROW_H
    const menuWidth = compact ? POPOVER_WIDTH_COMPACT : POPOVER_WIDTH_DEFAULT
    const naturalHeight = head + props.rows.length * rowH + 8
    const menuHeight = compact
      ? Math.min(naturalHeight, POPOVER_MAX_HEIGHT_COMPACT)
      : naturalHeight
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    const anchorStart = compact || props.popoverAnchorStart === true
    const pos = computeMargoPopoverPosition({
      triggerRect: rect,
      menuWidth,
      menuHeight,
      viewportTop: vv?.offsetTop ?? 0,
      viewportBottom: (vv?.offsetTop ?? 0) + (vv?.height ?? window.innerHeight),
      viewportWidth: vv?.width ?? window.innerWidth,
      viewportOffsetLeft: vv?.offsetLeft ?? 0,
      placement: compact ? 'beside' : 'below',
      anchorStart,
      besideColumnBoundaryX: compact
        ? (vv?.offsetLeft ?? 0) + (vv?.width ?? window.innerWidth) / 2
        : undefined,
    })
    setPopoverPos({ top: pos.top, left: pos.left, width: menuWidth })
  }, [open, presentation, props])

  useEffect(() => {
    if (!open || presentation === 'popover') return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open, presentation])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmBusy) return
        e.preventDefault()
        close()
        return
      }
      const panel = panelRef.current
      if (panel) trapFocus(panel, e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close, confirmBusy])

  useEffect(() => {
    if (!open) return
    const first = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)
    first?.focus()
  }, [open, popoverPos])

  if (!open || !mounted) return null

  const rootClass = [
    'margo-menu-sheet-root',
    `margo-menu-sheet-root--${presentation}`,
    presentation === 'popover' && props.variant === 'menu' && props.popoverCompact
      ? 'margo-menu-sheet-root--popover-compact'
      : '',
    presentation === 'popover' && props.variant === 'menu' && props.popoverRootClass
      ? props.popoverRootClass
      : '',
    isConfirm && props.primaryTone === 'brand' ? 'margo-menu-sheet-root--confirm-brand' : '',
    isConfirm && props.primaryTone !== 'brand' ? 'margo-menu-sheet-root--confirm-destructive' : '',
  ].filter(Boolean).join(' ')

  const panelStyle =
    presentation === 'popover' && popoverPos
      ? { top: popoverPos.top, left: popoverPos.left, width: popoverPos.width, position: 'fixed' as const }
      : undefined

  return createPortal(
    <div className={rootClass} style={{ zIndex }}>
      <button
        type="button"
        className="margo-menu-sheet__scrim"
        aria-label="Dismiss"
        onClick={close}
        disabled={!!confirmBusy}
      />
      <div className="margo-menu-sheet__frame">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="margo-menu-sheet__panel"
          style={panelStyle}
          onClick={(e) => e.stopPropagation()}
        >
          {presentation === 'sheet' ? (
            <div
              className="margo-menu-sheet__handle"
              aria-hidden
              onPointerDown={(e) => { dragY.current = e.clientY }}
              onPointerUp={(e) => {
                if (e.clientY - dragY.current > 48) close()
              }}
            />
          ) : null}
          {isConfirm ? (
            <>
              <p id={titleId} className="margo-menu-sheet__title">{props.title}</p>
              {props.message ? <div className="margo-menu-sheet__message">{props.message}</div> : null}
              {props.children}
              <div className="margo-menu-sheet__confirm-actions">
                <button
                  type="button"
                  className="margo-menu-sheet__confirm-primary"
                  disabled={props.primaryBusy}
                  onClick={() => { void props.onPrimary() }}
                >
                  {props.primaryBusy ? (
                    <span className="margo-menu-sheet__confirm-primary-inner">
                      <MargoInlineSpinner size={16} />
                    </span>
                  ) : (
                    props.primaryLabel
                  )}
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
              {presentation === 'popover' ? (
                <p id={titleId} className="margo-sr-only">Actions</p>
              ) : props.title || props.message ? (
                <div className="margo-menu-sheet__head">
                  {props.title ? <p id={titleId} className="margo-menu-sheet__title">{props.title}</p> : null}
                  {props.message ? <div className="margo-menu-sheet__message">{props.message}</div> : null}
                </div>
              ) : (
                <p id={titleId} className="margo-sr-only">Menu</p>
              )}
              <div role="menu" className="margo-menu-sheet__rows">
                {props.rows.map((row) => (
                  <div key={row.id}>
                    {row.separatorBefore ? <div className="margo-menu-sheet__sep" role="separator" /> : null}
                    <MenuRow row={row} onDone={close} />
                  </div>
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