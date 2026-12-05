'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CloseIcon } from '@/components/icons'
import { MargoInlineSpinner } from '@/components/margo-inline-spinner'
import {
  MAX_POST_REPORT_NOTE,
  POST_REPORT_REASONS,
  REPORT_REASON_LABELS,
  type PostReportReason,
} from '@/lib/post-report'

export type ReportTarget =
  | { kind: 'post'; postId: string }
  | { kind: 'profile'; profileId: string }

type Phase = 'reasons' | 'other' | 'thanks'

const MIN_SENDING_MS = 400

function delay(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function CheckSuccessIcon() {
  return (
    <span className="margo-report-dialog__success-icon" aria-hidden>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path
          d="M5 12.5l4.2 4.2L19 7"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

export function ReportDialog({
  open,
  onOpenChange,
  target,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: ReportTarget | null
}) {
  const [mounted, setMounted] = useState(false)
  const [phase, setPhase] = useState<Phase>('reasons')
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [activeReason, setActiveReason] = useState<PostReportReason | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [fadeKey, setFadeKey] = useState(0)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const titleId = useId()

  const reset = useCallback(() => {
    setPhase('reasons')
    setNote('')
    setSending(false)
    setActiveReason(null)
    setErrorMsg(null)
  }, [])

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) reset()
  }, [open, reset])

  useEffect(() => {
    if (phase === 'other' && open) {
      const t = window.setTimeout(() => noteRef.current?.focus(), 120)
      return () => window.clearTimeout(t)
    }
  }, [phase, open])

  const dismissLocked = sending

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissLocked) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, dismissLocked])

  const close = () => {
    if (dismissLocked) return
    onOpenChange(false)
  }

  const goThanks = () => {
    setFadeKey((k) => k + 1)
    setPhase('thanks')
    setSending(false)
    setActiveReason(null)
  }

  const submit = async (reason: PostReportReason, reasonNote?: string) => {
    if (!target || sending) return
    const started = Date.now()
    setSending(true)
    setActiveReason(reason)
    setErrorMsg(null)
    try {
      const url = target.kind === 'post' ? '/api/posts/report' : '/api/profile/report'
      const body =
        target.kind === 'post'
          ? { postId: target.postId, reason, note: reasonNote }
          : { profileId: target.profileId, reason, note: reasonNote }
      const res = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const elapsed = Date.now() - started
      if (elapsed < MIN_SENDING_MS) await delay(MIN_SENDING_MS - elapsed)

      if (res.status === 409) {
        goThanks()
        return
      }
      if (!res.ok) {
        setSending(false)
        setActiveReason(null)
        setFadeKey((k) => k + 1)
        setPhase('reasons')
        setErrorMsg('Could not send report.')
        return
      }
      goThanks()
    } catch {
      const elapsed = Date.now() - started
      if (elapsed < MIN_SENDING_MS) await delay(MIN_SENDING_MS - elapsed)
      setSending(false)
      setActiveReason(null)
      setFadeKey((k) => k + 1)
      setPhase('reasons')
      setErrorMsg('Could not send report.')
    }
  }

  const onPickReason = (reason: PostReportReason) => {
    if (sending) return
    if (reason === 'Other') {
      setFadeKey((k) => k + 1)
      setPhase('other')
      return
    }
    void submit(reason)
  }

  if (!open || !mounted || !target) return null

  const subtitle =
    sending ? 'Sending...' : phase === 'other' ? 'Add a short note (optional)' : 'Why are you reporting this?'

  return createPortal(
    <div className="margo-report-dialog-root" role="presentation">
      <button
        type="button"
        className="margo-report-dialog__scrim"
        aria-label="Dismiss"
        onClick={close}
        disabled={dismissLocked}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="margo-report-dialog__panel"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="margo-report-dialog__close"
          aria-label="Close"
          onClick={close}
          disabled={dismissLocked}
        >
          <CloseIcon size={18} color="var(--text-secondary)" />
        </button>

        <div key={fadeKey} className="margo-report-dialog__stage">
          {phase === 'thanks' ? (
            <div className="margo-report-dialog__thanks">
              <CheckSuccessIcon />
              <h2 className="margo-report-dialog__thanks-title">Thanks</h2>
              <p className="margo-report-dialog__thanks-line">We will review it.</p>
              <button type="button" className="margo-report-dialog__done" onClick={close}>
                Done
              </button>
            </div>
          ) : (
            <>
              <h2 id={titleId} className="margo-report-dialog__title">
                Report
              </h2>
              <p className="margo-report-dialog__subtitle">{subtitle}</p>

              {errorMsg ? (
                <div className="margo-report-dialog__inline-error" role="alert">
                  <p>{errorMsg}</p>
                  <button
                    type="button"
                    className="margo-report-dialog__inline-retry"
                    onClick={() => setErrorMsg(null)}
                  >
                    Retry
                  </button>
                </div>
              ) : null}

              {phase === 'other' ? (
                <div className="margo-report-dialog__other">
                  <textarea
                    ref={noteRef}
                    className="margo-report-dialog__note margo-report-dialog__note--reveal"
                    rows={3}
                    value={note}
                    disabled={sending}
                    onChange={(e) => setNote(e.target.value.slice(0, MAX_POST_REPORT_NOTE))}
                  />
                  <div className="margo-report-dialog__other-actions">
                    <button
                      type="button"
                      className="margo-report-dialog__done margo-report-dialog__done--quiet"
                      disabled={sending}
                      onClick={() => {
                        setFadeKey((k) => k + 1)
                        setPhase('reasons')
                      }}
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      className="margo-report-dialog__done margo-report-dialog__done--send"
                      disabled={sending}
                      onClick={() => void submit('Other', note.trim() || undefined)}
                    >
                      {sending ? <MargoInlineSpinner size={16} /> : 'Send'}
                    </button>
                  </div>
                </div>
              ) : (
                <ul className="margo-report-dialog__reasons" aria-busy={sending}>
                  {POST_REPORT_REASONS.map((reason) => {
                    const isActive = activeReason === reason
                    const dimOthers = sending && !isActive
                    return (
                      <li key={reason} className={dimOthers ? 'margo-report-dialog__reason-li--dim' : undefined}>
                        <button
                          type="button"
                          className={[
                            'margo-report-dialog__reason',
                            isActive ? 'margo-report-dialog__reason--pressed' : '',
                          ].join(' ')}
                          disabled={sending && !isActive}
                          onClick={() => onPickReason(reason)}
                        >
                          <span>{REPORT_REASON_LABELS[reason]}</span>
                          {isActive && sending ? <MargoInlineSpinner size={16} /> : <span className="margo-report-dialog__reason-spacer" />}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}