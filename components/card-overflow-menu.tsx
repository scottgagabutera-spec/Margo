'use client'

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { LibraryIcon, MoreIcon } from '@/components/icons'
import {
  MargoItemActionStrip,
  type MargoItemActionStripItem,
} from '@/components/margo-item-action-strip'
import {
  closeItemActionMenu,
  getItemActionMenuOpenKey,
  getItemActionMenuOpenScrollTop,
  ITEM_ACTION_SCROLL_CLOSE_PX,
  setItemActionMenuOpen,
  subscribeItemActionMenu,
} from '@/lib/margo-item-action-menu-bus'
import { UI_FONT } from '@/lib/fonts'

export type CardOverflowItem = {
  id: string
  label: string
  onSelect: () => void
  disabled?: boolean
  tone?: 'destructive'
  separatorBefore?: boolean
  icon?: ReactNode
}

const HOST_SELECTORS =
  '.margo-post-card, .margo-profile-lyric-row, .margo-item-action-host, .margo-in-place-menu-host, .margo-resonance-card, .margo-song-tile, .margo-library-row, .margo-lyric-back-row'

function readScrollerScrollTop(host: HTMLElement | null): number {
  if (!host) return typeof window !== 'undefined' ? window.scrollY : 0
  let el: HTMLElement | null = host
  while (el) {
    const style = typeof window !== 'undefined' ? window.getComputedStyle(el) : null
    const oy = style?.overflowY
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 2) {
      return el.scrollTop
    }
    el = el.parentElement
  }
  return typeof window !== 'undefined' ? window.scrollY : 0
}

export function CardOverflowMenu({
  items,
  ariaLabel = 'More actions',
  icon = 'more',
  label,
  compact = false,
  corner = false,
  open: openProp,
  onOpenChange,
  menuKey: menuKeyProp,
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
  menuKey?: string
}) {
  const autoKey = useId()
  const menuKey = menuKeyProp ?? autoKey
  const triggerRef = useRef<HTMLButtonElement>(null)
  const hostRef = useRef<HTMLElement | null>(null)
  const [stripHost, setStripHost] = useState<HTMLElement | null>(null)
  const openFromBus = useSyncExternalStore(
    subscribeItemActionMenu,
    () => getItemActionMenuOpenKey() === menuKey,
    () => false,
  )
  const isControlled = openProp !== undefined

  const setOpen = useCallback(
    (next: boolean) => {
      if (next) {
        const host = triggerRef.current?.closest(HOST_SELECTORS)
        setItemActionMenuOpen(menuKey, readScrollerScrollTop(host instanceof HTMLElement ? host : null))
      } else if (!isControlled || getItemActionMenuOpenKey() === menuKey) {
        closeItemActionMenu()
      }
      onOpenChange?.(next)
    },
    [isControlled, menuKey, onOpenChange],
  )

  const open = isControlled ? !!openProp : openFromBus
  void compact
  void corner

  useEffect(() => {
    if (!open) {
      hostRef.current?.classList.remove('margo-item-action-host--open')
      setStripHost(null)
      return
    }
    const host = triggerRef.current?.closest(HOST_SELECTORS)
    if (!(host instanceof HTMLElement)) return
    hostRef.current = host
    host.classList.add('margo-item-action-host--open')
    const slot =
      host.querySelector('.margo-item-action-strip-slot') ??
      host.querySelector('[data-margo-item-action-strip-slot]')
    setStripHost(slot instanceof HTMLElement ? slot : host)

    return () => {
      host.classList.remove('margo-item-action-host--open')
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  useEffect(() => {
    if (!open) return
    const token = { margoItemActionMenu: true, t: Date.now() }
    window.history.pushState(token, '')
    const onPop = () => {
      setOpen(false)
      triggerRef.current?.focus()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [open, setOpen])

  useEffect(() => {
    if (!open) return
    const startY = getItemActionMenuOpenScrollTop()
    const onScroll = () => {
      const nowY = readScrollerScrollTop(hostRef.current)
      if (Math.abs(nowY - startY) > ITEM_ACTION_SCROLL_CLOSE_PX) {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [open, setOpen])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      const t = e.target
      if (!(t instanceof Node)) return
      if (triggerRef.current?.contains(t)) return
      if (hostRef.current?.contains(t)) return
      setOpen(false)
    }
    document.addEventListener('click', onDoc, true)
    return () => document.removeEventListener('click', onDoc, true)
  }, [open, setOpen])

  useEffect(() => {
    return () => {
      if (getItemActionMenuOpenKey() === menuKey) closeItemActionMenu()
    }
  }, [menuKey])

  if (items.length === 0) return null

  const TriggerIcon = icon === 'library' ? LibraryIcon : MoreIcon
  const isPill = !!label
  const touchSize = corner ? 'var(--margo-touch-min)' : '48px'

  const stripItems: MargoItemActionStripItem[] = items.map((item) => ({
    id: item.id,
    label: item.label,
    disabled: item.disabled,
    tone: item.tone === 'destructive' ? 'destructive' : 'default',
    icon: item.icon,
    onSelect: item.onSelect,
  }))

  const strip =
    open && stripHost
      ? createPortal(
          <MargoItemActionStrip
            items={stripItems}
            open={open}
            ariaLabel={ariaLabel}
            onClose={() => {
              setOpen(false)
              triggerRef.current?.focus()
            }}
          />,
          stripHost,
        )
      : null

  return (
    <>
      <div
        style={{ position: 'relative', flexShrink: 0 }}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (open) setOpen(false)
            else setOpen(true)
          }}
          className={
            [
              isPill ? undefined : corner ? 'margo-card-corner-menu__btn' : 'margo-btn margo-btn--icon',
              open ? 'margo-item-action-trigger--open' : undefined,
            ]
              .filter(Boolean)
              .join(' ') || undefined
          }
          style={{
            width: isPill ? 'auto' : touchSize,
            height: touchSize,
            minWidth: isPill ? undefined : touchSize,
            minHeight: touchSize,
            padding: isPill ? '0 14px' : corner ? undefined : 0,
            borderRadius: isPill ? '50px' : '50%',
            border: open ? '1px solid var(--gold)' : '1px solid var(--border-hi)',
            background: open ? 'var(--gold)' : 'var(--margo-bar)',
            color: open ? '#111' : 'var(--text-secondary)',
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
      {strip}
    </>
  )
}