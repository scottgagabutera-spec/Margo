'use client'

import { useEffect } from 'react'
import { UI_FONT } from '@/lib/fonts'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  message: string
  primaryLabel?: string
  secondaryLabel?: string
  primaryBusy?: boolean
  onPrimary: () => void
  zIndex?: number
}

export function MargoDeleteConfirmDialog({
  open,
  onOpenChange,
  title,
  message,
  primaryLabel = 'Delete',
  secondaryLabel = 'Cancel',
  primaryBusy = false,
  onPrimary,
  zIndex = 280,
}: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !primaryBusy) onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, primaryBusy, onOpenChange])

  useEffect(() => {
    if (!open) return
    const token = { margoDeleteConfirm: true, t: Date.now() }
    window.history.pushState(token, '')
    const onPop = () => onOpenChange(false)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [open, onOpenChange])

  if (!open) return null

  return (
    <div
      className="margo-delete-confirm-root"
      style={{ zIndex }}
      role="presentation"
    >
      <button
        type="button"
        className="margo-delete-confirm-root__scrim"
        aria-label="Dismiss"
        disabled={primaryBusy}
        onClick={() => onOpenChange(false)}
      />
      <div
        className="margo-delete-confirm-card"
        role="alertdialog"
        aria-modal
        aria-labelledby="margo-delete-confirm-title"
        aria-describedby="margo-delete-confirm-desc"
      >
        <h3 id="margo-delete-confirm-title" className="margo-delete-confirm-card__title">
          {title}
        </h3>
        <p id="margo-delete-confirm-desc" className="margo-delete-confirm-card__message">
          {message}
        </p>
        <div className="margo-delete-confirm-card__actions">
          <button
            type="button"
            className="margo-delete-confirm-card__btn margo-delete-confirm-card__btn--neutral"
            disabled={primaryBusy}
            onClick={() => onOpenChange(false)}
            style={{ fontFamily: UI_FONT }}
          >
            {secondaryLabel}
          </button>
          <button
            type="button"
            className="margo-delete-confirm-card__btn margo-delete-confirm-card__btn--delete"
            disabled={primaryBusy}
            onClick={() => onPrimary()}
            style={{ fontFamily: UI_FONT }}
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  )
}