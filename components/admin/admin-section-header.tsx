'use client'

import Link from 'next/link'
import { BackButton } from '@/components/back-button'

export function AdminSectionHeader({
  title,
  description,
  showBackOnMobile = true,
}: {
  title: string
  description?: string
  showBackOnMobile?: boolean
}) {
  return (
    <header style={{ marginBottom: '24px' }}>
      <div
        className="admin-section-header-row"
        style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', marginBottom: description ? '8px' : 0 }}
      >
        {showBackOnMobile ? (
          <div className="admin-section-back-mobile" style={{ display: 'none', flexShrink: 0, paddingTop: 4 }}>
            <BackButton fallbackHref="/admin" />
          </div>
        ) : null}
        <div style={{ minWidth: 0, flex: 1 }}>
          <h1
            style={{
              fontFamily: 'var(--font-lora), serif',
              fontSize: '1.5rem',
              color: 'var(--text)',
              fontWeight: 400,
              margin: 0,
              lineHeight: 1.2,
            }}
          >
            {title}
          </h1>
          {description ? (
            <p
              style={{
                fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
                fontSize: '0.78rem',
                color: 'rgba(255,255,255,0.42)',
                lineHeight: 1.5,
                margin: '8px 0 0',
              }}
            >
              {description}
            </p>
          ) : null}
        </div>
      </div>
      <style>{`
        @media (max-width: 800px) {
          .admin-section-back-mobile { display: block !important; }
        }
      `}</style>
    </header>
  )
}

export function AdminLauncherCard({
  href,
  label,
  purpose,
  badge,
  warn,
}: {
  href: string
  label: string
  purpose: string
  badge?: number | null
  warn?: boolean
}) {
  return (
    <Link
      href={href}
      className="admin-pressable"
      prefetch
      style={{
        display: 'block',
        textDecoration: 'none',
        color: 'inherit',
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: '14px',
        padding: '16px',
        marginBottom: '10px',
        minHeight: 44,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
        <div style={{ minWidth: 0 }}>
          <p
            style={{
              fontFamily: 'var(--font-lora), serif',
              fontSize: '0.85rem',
              color: 'var(--text)',
              fontWeight: 600,
              marginBottom: '6px',
            }}
          >
            {label}
          </p>
          <p
            style={{
              fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
              fontSize: '0.72rem',
              color: 'rgba(255,255,255,0.4)',
              lineHeight: 1.45,
              margin: 0,
            }}
          >
            {purpose}
          </p>
        </div>
        {badge != null && badge > 0 ? (
          <span
            style={{
              flexShrink: 0,
              minWidth: 28,
              height: 28,
              borderRadius: 14,
              padding: '0 8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: warn ? '#ff6060' : 'var(--bg)',
              background: warn ? 'rgba(255,96,96,0.15)' : 'var(--gold)',
              border: warn ? '1px solid rgba(255,96,96,0.35)' : 'none',
            }}
          >
            {badge > 99 ? '99+' : badge}
          </span>
        ) : null}
      </div>
    </Link>
  )
}