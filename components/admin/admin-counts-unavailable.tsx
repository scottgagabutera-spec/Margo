'use client'

import { adminStyles as S } from '@/components/admin/admin-shared'

export function AdminCountsUnavailable({
  onRetry,
  busy,
}: {
  onRetry: () => void
  busy?: boolean
}) {
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 10,
        marginBottom: 16,
        padding: '10px 12px',
        borderRadius: 10,
        border: '1px solid rgba(255,96,96,0.25)',
        background: 'rgba(255,96,96,0.06)',
      }}
    >
      <p
        style={{
          flex: '1 1 160px',
          margin: 0,
          fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
          fontSize: '0.75rem',
          color: 'rgba(255,255,255,0.55)',
          lineHeight: 1.45,
        }}
      >
        Counts unavailable. Sections still work; numbers may be missing until the next refresh.
      </p>
      <button
        type="button"
        className="admin-pressable"
        onClick={onRetry}
        disabled={busy}
        style={{ ...S.ghostBtn, minHeight: 44, opacity: busy ? 0.6 : 1 }}
      >
        {busy ? 'Retrying…' : 'Retry counts'}
      </button>
    </div>
  )
}