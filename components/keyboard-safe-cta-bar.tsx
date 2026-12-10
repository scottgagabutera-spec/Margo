'use client'

import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useRef } from 'react'

const font = 'var(--font-lora), serif'

interface KeyboardSafeCtaBarProps {
  children: ReactNode
  /**
   * When true (keyboard open / tab bar hidden), sit on --margo-keyboard-inset.
   * When false, clear tab bar + mini-player via --margo-page-bottom.
   */
  keyboardOpen?: boolean
  /** Opaque bar surface (e.g. DM composer). Default keeps Compose fade gradient. */
  solidBackground?: boolean
  zIndex?: number
  /** Inner content max width — defaults to 640px (Compose). */
  contentMaxWidth?: number | string
  /**
   * Extra space between the buttons and tab bar / keyboard.
   * Compose destination CTAs use a larger gutter so they don't hug the tab bar.
   */
  bottomGutter?: number
  /**
   * Pin to layout bottom (tab bar inset) even when the keyboard is open.
   * Use on memory create so the bar does not ride above the keyboard and cover inputs.
   */
  pinToLayoutBottom?: boolean
  /**
   * DM thread mobile: composer lives inside the vv-sized shell (no --margo-keyboard-inset).
   */
  threadShellComposer?: boolean
}

/**
 * Pins primary actions above the on-screen keyboard using
 * --margo-keyboard-inset from useVisualViewport.
 * Reusable for Compose and future form flows.
 *
 * When the keyboard is closed, pad by --margo-page-bottom (tab bar +
 * mini-player) so Continue / primary actions stay above the player
 * overlay instead of sitting in the same band (player z-index is higher).
 * When the keyboard is open the tab bar is already height 0 and this bar
 * sits on the keyboard inset, so extra chrome padding is omitted.
 *
 * Publishes its own rendered height as --margo-cta-bar-h (same
 * ResizeObserver-publish pattern as --margo-tabbar-h / --margo-miniplayer-h)
 * so other fixed chrome — e.g. Compose's floating mini-player pill — can
 * stack above it without a guessed pixel offset.
 */
export function KeyboardSafeCtaBar({
  children,
  keyboardOpen = false,
  solidBackground = false,
  zIndex = 55,
  contentMaxWidth = 640,
  bottomGutter = 12,
  pinToLayoutBottom = false,
  threadShellComposer = false,
}: KeyboardSafeCtaBarProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const setH = () => {
      document.documentElement.style.setProperty('--margo-cta-bar-h', `${el.offsetHeight}px`)
    }
    setH()
    const ro = new ResizeObserver(setH)
    ro.observe(el)
    return () => {
      ro.disconnect()
      document.documentElement.style.setProperty('--margo-cta-bar-h', '0px')
    }
  }, [])

  const pageBottom = 'var(--margo-page-bottom, var(--margo-tabbar-h, 0px))'
  const safeBottom = 'var(--margo-safe-bottom, env(safe-area-inset-bottom, 0px))'

  const style: CSSProperties = threadShellComposer
    ? {
        position: 'relative',
        left: 'auto',
        right: 'auto',
        bottom: 'auto',
        zIndex: 'auto',
        flexShrink: 0,
        paddingTop: '12px',
        paddingLeft: '24px',
        paddingRight: '24px',
        paddingBottom: `calc(${bottomGutter}px + ${safeBottom})`,
        background: solidBackground ? 'var(--bg)' : 'var(--bg)',
        pointerEvents: 'none',
        boxSizing: 'border-box',
        width: '100%',
      }
    : {
    position: 'fixed',
    left: 0,
    right: 0,
    bottom: pinToLayoutBottom
      ? `calc(${bottomGutter}px + ${pageBottom} + ${safeBottom})`
      : 'var(--margo-keyboard-inset, 0px)',
    zIndex,
    paddingTop: '12px',
    paddingLeft: '24px',
    paddingRight: '24px',
    paddingBottom: pinToLayoutBottom
      ? safeBottom
      : keyboardOpen
        ? `${bottomGutter}px`
        : `calc(${bottomGutter}px + ${pageBottom} + ${safeBottom})`,
    background: solidBackground
      ? 'var(--bg)'
      : 'linear-gradient(to top, var(--bg) 55%, transparent)',
    pointerEvents: 'none',
  }

  return (
    <div ref={rootRef} style={style}>
      <div
        style={{
          pointerEvents: 'auto',
          maxWidth: typeof contentMaxWidth === 'number' ? `${contentMaxWidth}px` : contentMaxWidth,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          gap: '10px',
          fontFamily: font,
        }}
      >
        {children}
      </div>
    </div>
  )
}

export const keyboardSafePrimaryBtnClass = 'margo-btn margo-btn--primary margo-btn--form'

export const keyboardSafeSecondaryBtnClass = 'margo-btn margo-btn--secondary margo-btn--form'

/** Layout-only overrides for full-width compose CTAs (classes carry tokens). */
export const keyboardSafePrimaryBtnStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
}

export const keyboardSafeSecondaryBtnStyle: CSSProperties = {
  ...keyboardSafePrimaryBtnStyle,
}
