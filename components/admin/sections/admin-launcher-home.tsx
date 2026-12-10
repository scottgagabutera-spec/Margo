'use client'

import { useEffect } from 'react'
import { ADMIN_NAV_ITEMS } from '@/components/admin/admin-nav'
import { useAdminCounts } from '@/components/admin/admin-counts-context'
import { AdminCountsUnavailable } from '@/components/admin/admin-counts-unavailable'
import { AdminLauncherRow } from '@/components/admin/admin-launcher-row'
import { AdminStatCard } from '@/components/admin/admin-stat-card'
import { AdminHomeSkeleton } from '@/components/admin/admin-skeletons'
import { adminCountGt, formatAdminCount } from '@/components/admin/admin-ui-kit'

export function AdminLauncherHome() {
  const { counts, loading: countsLoading, error: countsError, refreshCounts } = useAdminCounts()

  useEffect(() => {
    void refreshCounts()
  }, [refreshCounts])

  const rowLabel = {
    fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
    fontSize: '0.55rem',
    color: 'rgba(255,255,255,0.28)',
    textTransform: 'uppercase' as const,
    letterSpacing: '1.5px',
    marginBottom: 10,
  }

  if (countsLoading && !counts) {
    return <AdminHomeSkeleton />
  }

  return (
    <div className="admin-home-content">
      <p
        style={{
          fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
          fontSize: '0.6rem',
          color: 'var(--gold)',
          letterSpacing: '3px',
          textTransform: 'uppercase',
          marginBottom: 8,
        }}
      >
        Internal
      </p>
      <h1
        style={{
          fontFamily: 'var(--font-lora), serif',
          fontSize: '1.5rem',
          color: 'var(--text)',
          fontWeight: 400,
          margin: '0 0 24px',
        }}
      >
        Margo Admin
      </h1>

      {countsError ? (
        <AdminCountsUnavailable busy={countsLoading} onRetry={() => void refreshCounts({ force: true })} />
      ) : null}

      {counts ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: 12,
            marginBottom: 24,
          }}
        >
          {adminCountGt(counts.pending_reports_total, 0) ? (
            <AdminStatCard
              href="/admin/reports?filter=pending"
              value={formatAdminCount(counts.pending_reports_total)}
              label="Reports to review"
              subtitle="Post and profile reports, pending"
              tone="action"
            />
          ) : null}
          {adminCountGt(counts.pending_artist_applications, 0) ? (
            <AdminStatCard
              href="/admin/artists?filter=pending"
              value={formatAdminCount(counts.pending_artist_applications)}
              label="Artist application"
              subtitle="Artist applications, status pending"
              tone="action"
            />
          ) : null}
        </div>
      ) : null}

      <p style={rowLabel}>Sections</p>
      {ADMIN_NAV_ITEMS.filter((item) => item.key !== 'home' && item.key !== 'launcher').map((item) => (
        <AdminLauncherRow
          key={item.key}
          href={item.href}
          label={item.label}
          purpose={item.purpose}
          iconKey={item.key}
          badge={counts ? item.badgeFromCounts?.(counts) ?? null : null}
        />
      ))}
    </div>
  )
}