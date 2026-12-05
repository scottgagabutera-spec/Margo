'use client'

import { useCallback, useState } from 'react'
import { MargoReportDialog } from '@/components/margo-report-dialog'
import {
  MAX_POST_REPORT_NOTE,
  POST_REPORT_REASONS,
  type PostReportReason,
  postReportSubmitEnabled,
} from '@/lib/post-report'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function ProfileReportDialog({
  open,
  onOpenChange,
  profileId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  profileId: string
}) {
  const [reason, setReason] = useState<PostReportReason | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const reset = useCallback(() => {
    setReason(null)
    setNote('')
    setMsg(null)
  }, [])

  const submit = async () => {
    if (!postReportSubmitEnabled(reason) || busy) return
    setBusy(true)
    setMsg(null)
    try {
      const res = await fetch('/api/profile/report', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId,
          reason,
          note: reason === 'Other' ? note : undefined,
        }),
      })
      if (res.status === 409) {
        setMsg('You already reported this profile.')
        return
      }
      if (!res.ok) {
        setMsg('Could not send report.')
        return
      }
      onOpenChange(false)
      reset()
    } finally {
      setBusy(false)
    }
  }

  return (
    <MargoReportDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset()
        onOpenChange(o)
      }}
      title="Report profile"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {POST_REPORT_REASONS.map((r) => (
          <label key={r} style={{ display: 'flex', gap: 8, alignItems: 'center', fontFamily: font, fontSize: '0.875rem' }}>
            <input
              type="radio"
              name="profile-report-reason"
              checked={reason === r}
              onChange={() => setReason(r)}
            />
            {r}
          </label>
        ))}
        {reason === 'Other' ? (
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, MAX_POST_REPORT_NOTE))}
            rows={3}
            style={{ width: '100%', fontFamily: font, fontSize: '0.8125rem' }}
          />
        ) : null}
        {msg ? <p style={{ color: 'var(--destructive)', fontSize: '0.8125rem' }}>{msg}</p> : null}
        <button
          type="button"
          disabled={!postReportSubmitEnabled(reason) || busy}
          onClick={() => void submit()}
          style={{
            minHeight: 48,
            borderRadius: 12,
            border: 'none',
            background: 'color-mix(in oklch, var(--destructive) 20%, transparent)',
            color: 'var(--destructive)',
            fontWeight: 600,
          }}
        >
          {busy ? 'Sending…' : 'Submit report'}
        </button>
      </div>
    </MargoReportDialog>
  )
}