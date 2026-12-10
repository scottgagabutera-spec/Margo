'use client'

import { useEffect, useState } from 'react'
import { useAdminCounts } from '@/components/admin/admin-counts-context'
import { AdminStatCard } from '@/components/admin/admin-stat-card'
import { useAdminOverview } from '@/components/admin/admin-overview-provider'
import { AdminCountsUnavailable } from '@/components/admin/admin-counts-unavailable'
import { AdminHomeSkeleton } from '@/components/admin/admin-skeletons'
import { adminStyles as S } from '@/components/admin/admin-shared'
import { adminCountGt, formatAdminCount } from '@/components/admin/admin-ui-kit'

function SignupSparkline({ days }: { days: { date: string; count: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.count))
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 28, width: '100%', marginTop: 8 }}>
      {days.map((d) => (
        <div
          key={d.date}
          title={`${d.date}: ${d.count}`}
          style={{
            flex: 1,
            minWidth: 2,
            height: `${Math.max(8, Math.round((d.count / max) * 100))}%`,
            background: d.count > 0 ? 'rgba(232,197,71,0.55)' : 'rgba(255,255,255,0.06)',
            borderRadius: 1,
          }}
        />
      ))}
    </div>
  )
}

export function AdminOverviewDashboard() {
  const { counts, loading: countsLoading, error: countsError, refreshCounts } = useAdminCounts()
  const {
    loadGrowthDetail,
    growthDetailLoaded,
    growthDetailLoading,
    data: overviewGrowth,
  } = useAdminOverview()
  const [growthOpen, setGrowthOpen] = useState(false)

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

  const byStatus = counts?.posts_top_level_by_status ?? {}
  const activePosts = byStatus.active ?? 0
  const hiddenPosts = byStatus.hidden ?? 0

  const toggleGrowth = () => {
    const next = !growthOpen
    setGrowthOpen(next)
    if (next && !growthDetailLoaded) void loadGrowthDetail()
  }

  const sparkDays = overviewGrowth?.growth.signupsByDay ?? []

  return (
    <div className="admin-overview-content">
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
        Overview
      </h1>

      {countsError ? (
        <AdminCountsUnavailable busy={countsLoading} onRetry={() => void refreshCounts({ force: true })} />
      ) : null}

      {!counts ? null : (
        <>
      <p style={rowLabel}>Needs attention</p>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))',
          gap: 12,
          marginBottom: 28,
        }}
      >
        {adminCountGt(counts.pending_reports_total, 0) ? (
          <AdminStatCard
            href="/admin/reports?filter=pending"
            value={formatAdminCount(counts.pending_reports_total)}
            label="Reports"
            subtitle="Post and profile reports, pending"
            tone="action"
          />
        ) : null}
        {adminCountGt(counts.pending_artist_applications, 0) ? (
          <AdminStatCard
            href="/admin/artists?filter=pending"
            value={formatAdminCount(counts.pending_artist_applications)}
            label="Applications"
            subtitle="Artist applications, pending"
            tone="action"
          />
        ) : null}
        {adminCountGt(counts.posts_flagged_top_level, 0) ? (
          <AdminStatCard
            href="/admin/posts?filter=flagged"
            value={formatAdminCount(counts.posts_flagged_top_level)}
            label="Flagged"
            subtitle="Top-level posts, flag_count > 0"
            tone="action"
          />
        ) : null}
      </div>

      <p style={rowLabel}>Platform</p>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))',
          gap: 12,
          marginBottom: 28,
        }}
      >
        <AdminStatCard
          href="/admin/posts?filter=active"
          value={activePosts}
          label="Active posts"
          subtitle="Top-level posts, status active"
        />
        <AdminStatCard
          href="/admin/posts?filter=hidden"
          value={hiddenPosts}
          label="Hidden"
          subtitle="Top-level posts, status hidden"
        />
        <AdminStatCard
          href="/admin/catalog"
          value={formatAdminCount(counts.songs_live)}
          label="Live songs"
          subtitle="Songs table, status live"
          tone="positive"
        />
        <AdminStatCard
          href="/admin/artists?filter=approved"
          value={formatAdminCount(counts.artists_approved)}
          label="Artists"
          subtitle="Profiles with is_artist true"
          tone="positive"
        />
        {adminCountGt(counts.artists_needing_attention, 0) ? (
          <AdminStatCard
            href="/admin/artists?section=moderation"
            value={formatAdminCount(counts.artists_needing_attention)}
            label="Artists attention"
            subtitle="Artist status warned, frozen, or removed"
            tone="action"
          />
        ) : null}
      </div>

      <p style={rowLabel}>Growth</p>
      <button
        type="button"
        className="admin-pressable"
        onClick={toggleGrowth}
        style={{
          ...S.card,
          width: '100%',
          textAlign: 'center',
          cursor: 'pointer',
          font: 'inherit',
          color: 'inherit',
          padding: '18px 14px',
          minHeight: 44,
        }}
      >
        <p
          style={{
            fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
            fontSize: '0.55rem',
            color: 'var(--gold)',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            margin: '0 0 8px',
          }}
        >
          Growth
        </p>
        {!growthOpen ? (
          <p
            style={{
              fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
              fontSize: '0.78rem',
              color: 'rgba(255,255,255,0.45)',
              margin: 0,
            }}
          >
            {counts.signups_total} signups, all time. Tap to load the daily chart (last 30 days).
          </p>
        ) : growthDetailLoading ? (
          <AdminHomeSkeleton />
        ) : (
          <div>
            <p
              style={{
                fontFamily: 'var(--font-lora), serif',
                fontSize: '1.5rem',
                color: 'var(--gold)',
                fontWeight: 700,
                margin: '0 0 4px',
                textAlign: 'center',
              }}
            >
              {counts.signups_total}
            </p>
            <p
              style={{
                fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
                fontSize: '0.55rem',
                color: 'rgba(255,255,255,0.35)',
                margin: '0 0 8px',
                textAlign: 'center',
              }}
            >
              Total signups, all time
            </p>
            {growthDetailLoaded && sparkDays.some((d) => d.count > 0) ? (
              <SignupSparkline days={sparkDays} />
            ) : null}
            {growthDetailLoaded ? (
              <p
                style={{
                  fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
                  fontSize: '0.62rem',
                  color: 'rgba(255,255,255,0.3)',
                  marginTop: 8,
                }}
              >
                Daily signups, last 30 days (Africa/Kigali)
              </p>
            ) : null}
          </div>
        )}
      </button>
        </>
      )}
    </div>
  )
}