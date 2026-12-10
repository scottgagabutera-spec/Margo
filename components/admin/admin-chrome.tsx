'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { BackButton } from '@/components/back-button'
import { ADMIN_NAV_ITEMS, type AdminNavKey } from '@/components/admin/admin-nav'
import { useAdminOverview } from '@/components/admin/admin-overview-provider'
import { ADMIN_PAGE_BG, adminStyles as S } from '@/components/admin/admin-shared'

function navKeyFromPath(pathname: string): AdminNavKey {
  if (pathname === '/admin' || pathname === '/admin/') return 'home'
  if (pathname.startsWith('/admin/founding')) return 'founding'
  if (pathname.startsWith('/admin/artists')) return 'artists'
  if (pathname.startsWith('/admin/posts')) return 'posts'
  if (pathname.startsWith('/admin/catalog')) return 'catalog'
  if (pathname.startsWith('/admin/reports')) return 'reports'
  return 'home'
}

export function AdminChrome({
  children,
  onSignOut,
}: {
  children: ReactNode
  onSignOut: () => void
}) {
  const pathname = usePathname() || '/admin'
  const active = navKeyFromPath(pathname)
  const { data, ensureOverview } = useAdminOverview()

  useEffect(() => {
    void ensureOverview()
  }, [ensureOverview])

  const navLink = (item: (typeof ADMIN_NAV_ITEMS)[number], opts?: { mobile?: boolean }) => {
    const isActive = item.key === active
    const badge = data && item.badgeFromOverview ? item.badgeFromOverview(data) : null
    return (
      <Link
        key={item.key}
        href={item.href}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          width: opts?.mobile ? 'auto' : '100%',
          textAlign: opts?.mobile ? 'center' : 'left',
          padding: opts?.mobile ? '8px 14px' : '10px 14px',
          background: isActive ? 'rgba(232,197,71,0.08)' : 'transparent',
          border: 'none',
          borderLeft: opts?.mobile ? 'none' : (isActive ? '2px solid var(--gold)' : '2px solid transparent'),
          borderBottom: opts?.mobile ? (isActive ? '2px solid var(--gold)' : '2px solid transparent') : 'none',
          borderRadius: opts?.mobile ? 0 : '0 8px 8px 0',
          textDecoration: 'none',
          fontFamily: 'var(--font-lora), serif',
          fontSize: '0.6rem',
          fontWeight: 700,
          letterSpacing: '2px',
          textTransform: 'uppercase',
          color: isActive ? 'var(--gold)' : 'rgba(255,255,255,0.35)',
          whiteSpace: 'nowrap',
        }}
      >
        <span>{item.label}</span>
        {badge != null && badge > 0 ? (
          <span style={{
            fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
            fontSize: '0.65rem',
            fontWeight: 700,
            color: 'var(--bg)',
            background: 'var(--gold)',
            borderRadius: 10,
            padding: '1px 6px',
            minWidth: 18,
            textAlign: 'center',
          }}>
            {badge > 99 ? '99+' : badge}
          </span>
        ) : null}
      </Link>
    )
  }

  return (
    <div style={{ ...ADMIN_PAGE_BG }}>
      <div
        className="admin-shell-grid"
        style={{
          maxWidth: '1100px',
          margin: '0 auto',
          padding: 'calc(var(--nav-height, 72px) + 16px) 24px var(--margo-page-padding-bottom)',
          display: 'grid',
          gridTemplateColumns: '200px 1fr',
          gap: '32px',
          alignItems: 'start',
        }}
      >
        <aside className="admin-sidebar" style={{ position: 'sticky', top: 'calc(var(--nav-height, 72px) + 16px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '28px' }}>
            <BackButton fallbackHref="/feed" />
            <div>
              <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'var(--gold)', letterSpacing: '3px', textTransform: 'uppercase', marginBottom: '4px' }}>Internal</p>
              <h1 style={{ fontFamily: 'var(--font-lora), serif', fontSize: '1.25rem', color: 'var(--text)', fontWeight: 400, margin: 0 }}>Platform</h1>
            </div>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginBottom: '24px' }}>
            {ADMIN_NAV_ITEMS.map((item) => navLink(item))}
          </nav>

          <button type="button" onClick={onSignOut} style={{ ...S.ghostBtn, width: '100%' }}>
            Sign Out
          </button>
          <p style={{
            fontFamily: 'var(--font-lora), serif',
            fontSize: '0.55rem',
            color: 'rgba(255,255,255,0.28)',
            margin: '20px 0 0',
            lineHeight: 1.5,
          }}>
            <Link href="/forgot-password" style={{ color: 'var(--gold)', textDecoration: 'none' }}>Forgot password?</Link>
          </p>
        </aside>

        <main style={{ minWidth: 0 }}>
          <div className="admin-mobile-bar" style={{ display: 'none', marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {active !== 'home' ? <BackButton fallbackHref="/admin" /> : null}
                <div>
                  <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'var(--gold)', letterSpacing: '3px', textTransform: 'uppercase', marginBottom: '2px' }}>Internal</p>
                  <h1 style={{ fontFamily: 'var(--font-lora), serif', fontSize: '1.2rem', color: 'var(--text)', fontWeight: 400, margin: 0 }}>Platform</h1>
                </div>
              </div>
              <button type="button" onClick={onSignOut} style={S.ghostBtn}>Sign Out</button>
            </div>
          </div>
          {children}
        </main>
      </div>

      <style>{`
        @media (max-width: 800px) {
          .admin-shell-grid {
            grid-template-columns: 1fr !important;
            gap: 0 !important;
            padding-top: calc(var(--nav-height, 72px) + 16px) !important;
          }
          .admin-sidebar { display: none !important; }
          .admin-mobile-bar { display: block !important; }
        }
      `}</style>
    </div>
  )
}