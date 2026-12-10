'use client'

import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { BackButton } from '@/components/back-button'
import { useAdminSignOut } from '@/components/admin/admin-sign-out-context'

export const ADMIN_CONTROL_HEIGHT = 44
export const ADMIN_RADIUS = 12

const uiFont = 'var(--font-geist-sans), system-ui, sans-serif'
const headingFont = 'var(--font-lora), serif'

const baseButton: CSSProperties = {
  minHeight: ADMIN_CONTROL_HEIGHT,
  padding: '0 16px',
  borderRadius: ADMIN_RADIUS,
  fontFamily: uiFont,
  fontSize: '0.65rem',
  fontWeight: 700,
  letterSpacing: '1px',
  textTransform: 'uppercase',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxSizing: 'border-box',
}

export function AdminSignOutButton({
  className,
  fullWidth,
}: {
  className?: string
  fullWidth?: boolean
}) {
  const signOut = useAdminSignOut()
  return (
    <button
      type="button"
      className={className ? `admin-pressable ${className}` : 'admin-pressable'}
      onClick={() => signOut()}
      style={{
        ...baseButton,
        background: 'transparent',
        color: 'var(--gold)',
        border: '1px solid var(--gold-border)',
        flexShrink: 0,
        width: fullWidth ? '100%' : undefined,
      }}
    >
      Sign out
    </button>
  )
}

export function AdminPageHeader({
  title,
  description,
}: {
  title: string
  description?: string
}) {
  return (
    <header style={{ marginBottom: 20 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: description ? 8 : 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0, flex: 1 }}>
          <div className="admin-page-header-back" style={{ display: 'none', flexShrink: 0, paddingTop: 4 }}>
            <BackButton fallbackHref="/admin" />
          </div>
          <div style={{ minWidth: 0 }}>
            <h1
              style={{
                fontFamily: headingFont,
                fontSize: '1.35rem',
                fontWeight: 400,
                color: 'var(--text)',
                margin: 0,
                lineHeight: 1.2,
              }}
            >
              {title}
            </h1>
            {description ? (
              <p
                style={{
                  fontFamily: uiFont,
                  fontSize: '0.78rem',
                  color: 'rgba(255,255,255,0.42)',
                  margin: '8px 0 0',
                  lineHeight: 1.45,
                }}
              >
                {description}
              </p>
            ) : null}
          </div>
        </div>
        <div className="admin-page-header-signout">
          <AdminSignOutButton />
        </div>
      </div>
      <style>{`
        @media (max-width: 800px) {
          .admin-page-header-back { display: block !important; }
        }
        @media (min-width: 801px) {
          .admin-page-header-signout { display: none; }
        }
      `}</style>
    </header>
  )
}

export function AdminStatusPill({
  tone,
  children,
}: {
  tone: 'active' | 'pending' | 'ended' | 'neutral' | 'danger'
  children: ReactNode
}) {
  const styles: Record<string, CSSProperties> = {
    active: { color: '#5fd68a', borderColor: 'rgba(95,214,138,0.35)', background: 'rgba(95,214,138,0.12)' },
    pending: { color: 'var(--gold)', borderColor: 'var(--gold-border)', background: 'rgba(232,197,71,0.1)' },
    ended: { color: 'rgba(255,255,255,0.45)', borderColor: 'rgba(255,255,255,0.12)', background: 'transparent' },
    neutral: { color: 'rgba(255,255,255,0.5)', borderColor: 'rgba(255,255,255,0.12)', background: 'transparent' },
    danger: { color: '#ff6060', borderColor: 'rgba(255,96,96,0.35)', background: 'rgba(255,96,96,0.08)' },
  }
  return (
    <span
      style={{
        fontFamily: uiFont,
        fontSize: '0.55rem',
        fontWeight: 700,
        letterSpacing: '1px',
        textTransform: 'uppercase',
        padding: '4px 8px',
        borderRadius: 8,
        border: '1px solid',
        ...styles[tone],
      }}
    >
      {children}
    </span>
  )
}

export function AdminActionButton({
  variant = 'ghost',
  href,
  onClick,
  disabled,
  children,
  fullWidth,
}: {
  variant?: 'primary' | 'danger' | 'ghost'
  href?: string
  onClick?: () => void
  disabled?: boolean
  children: ReactNode
  fullWidth?: boolean
}) {
  const variantStyle: CSSProperties =
    variant === 'primary'
      ? { background: 'var(--gold)', color: 'var(--bg)', border: 'none' }
      : variant === 'danger'
        ? { background: 'transparent', color: '#ff6060', border: '1px solid rgba(255,96,96,0.4)' }
        : { background: 'transparent', color: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.12)' }

  const style: CSSProperties = {
    ...baseButton,
    ...variantStyle,
    width: fullWidth ? '100%' : undefined,
    opacity: disabled ? 0.55 : 1,
    textDecoration: 'none',
  }

  if (href) {
    return (
      <Link href={href} className="admin-pressable" prefetch style={style}>
        {children}
      </Link>
    )
  }

  return (
    <button type="button" className="admin-pressable" disabled={disabled} onClick={onClick} style={style}>
      {children}
    </button>
  )
}

export function AdminFilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="admin-pressable"
      onClick={onClick}
      style={{
        ...baseButton,
        padding: '0 14px',
        flexShrink: 0,
        background: active ? 'rgba(232,197,71,0.08)' : 'transparent',
        color: active ? 'var(--gold)' : 'rgba(255,255,255,0.45)',
        border: active ? '1px solid var(--gold-border)' : '1px solid rgba(255,255,255,0.1)',
      }}
    >
      {children}
    </button>
  )
}

export function AdminChipScrollRow({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 8,
        overflowX: 'auto',
        flexWrap: 'nowrap',
        marginBottom: 14,
        paddingBottom: 4,
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {children}
    </div>
  )
}

export function AdminEmptyState({ children }: { children: ReactNode }) {
  return (
    <p
      style={{
        fontFamily: uiFont,
        fontSize: '0.8rem',
        color: 'rgba(255,255,255,0.38)',
        padding: '20px 0',
        margin: 0,
        textAlign: 'center',
      }}
    >
      {children}
    </p>
  )
}

export function AdminCard({
  children,
  style,
  onClick,
}: {
  children: ReactNode
  style?: CSSProperties
  onClick?: () => void
}) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick()
              }
            }
          : undefined
      }
      style={{
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: 14,
        padding: 16,
        marginBottom: 10,
        cursor: onClick ? 'pointer' : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export function formatAdminCount(value: number | null | undefined): string {
  if (value == null) return '—'
  return String(value)
}

export function adminCountGt(value: number | null | undefined, min: number): boolean {
  return value != null && value > min
}

export function reportsSubtitle(pendingCount: number | null | undefined, partial: boolean): string {
  if (pendingCount != null && pendingCount > 0) {
    return `${formatAdminCount(pendingCount)} to review${partial ? ' partial' : ''}. Post and profile.`
  }
  if (partial) {
    return 'Post and profile reports. Counts partial.'
  }
  return 'Post and profile reports.'
}