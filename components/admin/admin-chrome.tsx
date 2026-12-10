'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { BackButton } from '@/components/back-button'
import { ADMIN_NAV_ITEMS, type AdminNavKey } from '@/components/admin/admin-nav'
import { useAdminCounts } from '@/components/admin/admin-counts-context'
import { adminBadgeStyle } from '@/components/admin/admin-metric-colors'
import { AdminSignOutProvider } from '@/components/admin/admin-sign-out-context'
import { AdminSignOutButton } from '@/components/admin/admin-ui-kit'
import { ADMIN_PAGE_BG } from '@/components/admin/admin-shared'

function navKeyFromPath(pathname: string): AdminNavKey {
  if (pathname === '/admin' || pathname === '/admin/') return 'launcher'
  if (pathname === '/admin/overview' || pathname.startsWith('/admin/overview/')) return 'home'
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
  const { counts, refreshCounts } = useAdminCounts()
  const isLauncher = active === 'launcher'
  const isOverview = active === 'home'

  useEffect(() => {
    void refreshCounts()
  }, [refreshCounts])

  const navLink = (item: (typeof ADMIN_NAV_ITEMS)[number]) => {
    const isActive = item.key === active
    const badge = counts && item.badgeFromCounts ? item.badgeFromCounts(counts) : null
    const pill = badge?.kind === 'pill' ? adminBadgeStyle('action', badge.value) : null
    const caption = badge?.kind === 'caption' ? badge.text : null

    return (
      <Link
        key={item.key}
        href={item.href}
        prefetch
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          width: '100%',
          textAlign: 'left',
          padding: '10px 14px',
          background: isActive ? 'rgba(232,197,71,0.08)' : 'transparent',
          border: 'none',
          borderLeft: isActive ? '2px solid var(--gold)' : '2px solid transparent',
          borderRadius: '0 8px 8px 0',
          textDecoration: 'none',
          fontFamily: 'var(--font-lora), serif',
          fontSize: '0.6rem',
          fontWeight: 700,
          letterSpacing: '2px',
          textTransform: 'uppercase',
          color: isActive ? 'var(--gold)' : 'rgba(255,255,255,0.35)',
        }}
      >
        <span>{item.label}</span>
        {pill && badge?.kind === 'pill' ? <span style={pill}>{badge.value}</span> : null}
        {caption && !pill ? (
          <span style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.6rem', color: 'rgba(255,255,255,0.35)', fontWeight: 500, letterSpacing: 0 }}>
            {caption}
          </span>
        ) : null}
      </Link>
    )
  }

  return (
    <AdminSignOutProvider onSignOut={onSignOut}>
    <div style={{ ...ADMIN_PAGE_BG }}>
      <div
        className="admin-shell-grid"
        style={{
          maxWidth: 1100,
          margin: '0 auto',
          padding: 'calc(var(--nav-height, 72px) + 16px) 24px var(--margo-page-padding-bottom)',
          display: 'grid',
          gridTemplateColumns: '200px 1fr',
          gap: 32,
          alignItems: 'start',
        }}
      >
        <aside className="admin-sidebar" style={{ position: 'sticky', top: 'calc(var(--nav-height, 72px) + 16px)' }}>
          {!isLauncher && !isOverview ? (
            <div style={{ marginBottom: 16 }}>
              <BackButton fallbackHref="/admin" />
            </div>
          ) : isLauncher || isOverview ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
              <BackButton fallbackHref="/feed" />
              <div>
                <p style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.55rem', color: 'var(--gold)', letterSpacing: '3px', textTransform: 'uppercase', marginBottom: 4 }}>Internal</p>
                <h1 style={{ fontFamily: 'var(--font-lora), serif', fontSize: '1.25rem', color: 'var(--text)', fontWeight: 400, margin: 0 }}>
                  {isOverview ? 'Overview' : 'Margo Admin'}
                </h1>
              </div>
            </div>
          ) : null}

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 24 }}>
            {ADMIN_NAV_ITEMS.map((item) => navLink(item))}
          </nav>

          <div style={{ width: '100%' }}>
            <AdminSignOutButton fullWidth />
          </div>
        </aside>

        <main style={{ minWidth: 0, maxWidth: 720 }}>
          <div className="admin-mobile-bar" style={{ display: 'none', marginBottom: 20 }}>
            {!isLauncher ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                <BackButton fallbackHref="/admin" />
              </div>
            ) : null}
            {isLauncher || isOverview ? <AdminSignOutButton /> : null}
          </div>
          {children}
        </main>
      </div>

      <style>{`
        .admin-pressable:active {
          transform: scale(0.98);
          background: rgba(255,255,255,0.05);
        }
        .admin-pressable:focus-visible {
          outline: 2px solid var(--gold);
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .admin-pressable:active { transform: none; }
        }
        @media (max-width: 800px) {
          .admin-shell-grid {
            grid-template-columns: 1fr !important;
            gap: 0 !important;
          }
          .admin-sidebar { display: none !important; }
          .admin-mobile-bar { display: flex !important; justify-content: space-between; align-items: center; }
        }
        @media (min-width: 801px) {
          .admin-home-content > h1,
          .admin-home-content > p:first-of-type,
          .admin-overview-content > h1,
          .admin-overview-content > p:first-of-type { display: none; }
        }
      `}</style>
    </div>
    </AdminSignOutProvider>
  )
}