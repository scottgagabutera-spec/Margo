'use client'

import { useCallback, useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { CloseIcon, ChevronRightIcon } from '@/components/icons'
import {
  MAX_POST_REPORT_NOTE,
  POST_REPORT_REASONS,
  REPORT_REASON_LABELS,
  type PostReportReason,
} from '@/lib/post-report'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export type ReportTarget =
  | { kind: 'post'; postId: string }
  | { kind: 'profile'; profileId: string }

type Phase = 'reasons' | 'other' | 'thanks' | 'error'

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
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const titleId = useId()

  const reset = useCallback(() => {
    setPhase('reasons')
    setNote('')
    setBusy(false)
    setErrorMsg(null)
  }, [])

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) reset()
  }, [open, reset])

  const close = () => onOpenChange(false)

  const submit = async (reason: PostReportReason, reasonNote?: string) => {
    if (!target || busy) return
    setBusy(true)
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
      if (res.status === 409) {
        setPhase('thanks')
        return
      }
      if (!res.ok) {
        setErrorMsg('Could not send report.')
        setPhase('error')
        return
      }
      setPhase('thanks')
    } catch {
      setErrorMsg('Could not send report.')
      setPhase('error')
    } finally {
      setBusy(false)
    }
  }

  const onPickReason = (reason: PostReportReason) => {
    if (reason === 'Other') {
      setPhase('other')
      return
    }
    void submit(reason)
  }

  if (!open || !mounted || !target) return null

  return createPortal(
    <div className="margo-report-dialog-root" role="presentation">
      <button type="button" className="margo-report-dialog__scrim" aria-label="Dismiss" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="margo-report-dialog__panel"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="margo-report-dialog__close" aria-label="Close" onClick={close}>
          <CloseIcon size={18} color="var(--text-secondary)" />
        </button>

        {phase === 'thanks' ? (
          <div className="margo-report-dialog__thanks">
            <p>Thanks. We will review it.</p>
            <button type="button" className="margo-report-dialog__done" onClick={close}>Done</button>
          </div>
        ) : phase === 'error' ? (
          <div className="margo-report-dialog__error">
            <p>{errorMsg ?? 'Could not send report.'}</p>
            <div className="margo-report-dialog__error-actions">
              <button type="button" className="margo-report-dialog__done" onClick={() => setPhase('reasons')}>Retry</button>
              <button type="button" className="margo-report-dialog__done margo-report-dialog__done--quiet" onClick={close}>Close</button>
            </div>
          </div>
        ) : phase === 'other' ? (
          <div>
            <h2 className="margo-report-dialog__title">Report</h2>
            <p className="margo-report-dialog__subtitle">Add a short note (optional)</p>
            <textarea
              className="margo-report-dialog__note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, MAX_POST_REPORT_NOTE))}
            />
            <div className="margo-report-dialog__other-actions">
              <button type="button" className="margo-report-dialog__done margo-report-dialog__done--quiet" onClick={() => setPhase('reasons')}>Back</button>
              <button type="button" className="margo-report-dialog__done" disabled={busy} onClick={() => void submit('Other', note.trim() || undefined)}>
                {busy ? 'Sending…' : 'Send'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <h2 id={titleId} className="margo-report-dialog__title">Report</h2>
            <p className="margo-report-dialog__subtitle">Why are you reporting this?</p>
            <ul className="margo-report-dialog__reasons">
              {POST_REPORT_REASONS.map((reason) => (
                <li key={reason}>
                  <button
                    type="button"
                    className="margo-report-dialog__reason"
                    disabled={busy}
                    onClick={() => onPickReason(reason)}
                  >
                    <span>{REPORT_REASON_LABELS[reason]}</span>
                    <ChevronRightIcon size={20} color="var(--text-muted)" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}