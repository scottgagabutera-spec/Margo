'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { TYPE, UI_FONT } from '@/lib/fonts'

const font = UI_FONT
const AUTO_HIDE_MS = 3000
const ENTER_MS = 180

export type PromotePremiumMessageKind =
  | 'warning'
  | 'needs_choice'
  | 'working'
  | 'success'
  | 'failed'

export type PromotePremiumMessagePayload = {
  id: number
  kind: PromotePremiumMessageKind
  text: string
  progress?: number
  actionLabel?: string
  onAction?: () => void
  /** When true, do not auto-dismiss (publish progress). */
  persist?: boolean
}

type PromotePremiumMessageContextValue = {
  show: (payload: Omit<PromotePremiumMessagePayload, 'id'>) => void
  dismiss: () => void
}

const PromotePremiumMessageContext = createContext<PromotePremiumMessageContextValue | null>(null)

function borderForKind(kind: PromotePremiumMessageKind): string {
  if (kind === 'success') return 'var(--success, #5cb85c)'
  if (kind === 'failed') return 'var(--error, #e85d6c)'
  return 'var(--gold-border)'
}

function dotForKind(kind: PromotePremiumMessageKind): string {
  if (kind === 'success') return 'var(--success, #5cb85c)'
  if (kind === 'failed') return 'var(--error, #e85d6c)'
  return 'var(--gold)'
}

function PromotePremiumMessageCard({
  message,
  visible,
}: {
  message: PromotePremiumMessagePayload
  visible: boolean
}) {
  const { kind, text, progress, actionLabel, onAction } = message
  const showProgress = kind === 'working' && typeof progress === 'number'

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        pointerEvents: 'auto',
        width: 'min(420px, calc(100vw - 32px))',
        margin: '0 auto',
        padding: showProgress ? '12px 14px' : '10px 14px',
        borderRadius: 14,
        border: `1px solid ${borderForKind(kind)}`,
        background: 'rgba(12, 11, 16, 0.92)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
        fontFamily: font,
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(8px)',
        transition: `opacity ${ENTER_MS}ms ease, transform ${ENTER_MS}ms ease`,
      }}
    >
      {showProgress ? (
        <>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 8,
          }}>
            <span style={{ fontSize: TYPE.secondary, color: 'var(--text)', fontWeight: 500 }}>
              {text}
            </span>
            <span style={{ fontSize: TYPE.secondary, color: 'var(--gold)', fontWeight: 600 }}>
              {Math.round(progress ?? 0)}%
            </span>
          </div>
          <div style={{
            height: 4,
            borderRadius: 999,
            background: 'var(--border)',
            overflow: 'hidden',
          }}>
            <div style={{
              height: '100%',
              width: `${Math.max(0, Math.min(100, progress ?? 0))}%`,
              background: 'var(--gold)',
              borderRadius: 999,
              transition: 'width 120ms linear',
            }} />
          </div>
        </>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            aria-hidden
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: dotForKind(kind),
              boxShadow: `0 0 10px ${dotForKind(kind)}`,
              flexShrink: 0,
            }}
          />
          <span style={{
            flex: 1,
            fontSize: TYPE.secondary,
            color: 'var(--text)',
            lineHeight: 1.35,
          }}>
            {text}
          </span>
          {actionLabel && onAction ? (
            <button
              type="button"
              onClick={onAction}
              style={{
                minHeight: 44,
                minWidth: 44,
                padding: '0 8px',
                border: 'none',
                background: 'transparent',
                color: 'var(--gold)',
                fontFamily: font,
                fontSize: TYPE.secondary,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {actionLabel}
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}

export function PromotePremiumMessageProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<PromotePremiumMessagePayload | null>(null)
  const [visible, setVisible] = useState(false)
  const idRef = useRef(0)
  const hideTimerRef = useRef<number | null>(null)

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current != null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
  }, [])

  const dismiss = useCallback(() => {
    clearHideTimer()
    setVisible(false)
    window.setTimeout(() => setMessage(null), ENTER_MS)
  }, [clearHideTimer])

  const show = useCallback((payload: Omit<PromotePremiumMessagePayload, 'id'>) => {
    clearHideTimer()
    idRef.current += 1
    setMessage({ ...payload, id: idRef.current })
    requestAnimationFrame(() => setVisible(true))
    if (!payload.persist) {
      hideTimerRef.current = window.setTimeout(() => dismiss(), AUTO_HIDE_MS)
    }
  }, [clearHideTimer, dismiss])

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss])

  useEffect(() => () => clearHideTimer(), [clearHideTimer])

  return (
    <PromotePremiumMessageContext.Provider value={value}>
      {children}
      <PromotePremiumMessagePortal message={message} visible={visible} />
    </PromotePremiumMessageContext.Provider>
  )
}

function PromotePremiumMessagePortal({
  message,
  visible,
}: {
  message: PromotePremiumMessagePayload | null
  visible: boolean
}) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted || !message) return null

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: '42vh',
        left: 0,
        right: 0,
        zIndex: 290,
        display: 'flex',
        justifyContent: 'center',
        padding: '0 16px',
        pointerEvents: 'none',
      }}
    >
      <PromotePremiumMessageCard message={message} visible={visible} />
    </div>,
    document.body,
  )
}

export function usePromotePremiumMessage(): PromotePremiumMessageContextValue {
  const ctx = useContext(PromotePremiumMessageContext)
  if (!ctx) {
    return {
      show: () => {},
      dismiss: () => {},
    }
  }
  return ctx
}