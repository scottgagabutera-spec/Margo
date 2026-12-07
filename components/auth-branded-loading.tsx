'use client'

import { MargoLogoLoader } from '@/components/margo-logo-loader'
import { TYPE, UI_FONT } from '@/lib/fonts'

const ui = UI_FONT

/** Branded hold state during auth handoff (confirm, sign out, full navigation). */
export function AuthBrandedLoading({ label = 'Setting up your account' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '16px',
        padding: '32px 16px',
        minHeight: '200px',
        background: 'var(--bg)',
      }}
    >
      <MargoLogoLoader size={44} />
      <p style={{
        fontFamily: ui,
        fontSize: TYPE.secondary,
        color: 'var(--text-secondary)',
        margin: 0,
        textAlign: 'center',
      }}>
        {label}
      </p>
    </div>
  )
}