'use client'

import Link from 'next/link'
import { useEffect, useState, type CSSProperties } from 'react'
import { ADMIN_NAV_ITEMS } from '@/components/admin/admin-nav'
import { useAdminOverview } from '@/components/admin/admin-overview-provider'
import { AdminLauncherCard, AdminSectionHeader } from '@/components/admin/admin-section-header'
import { adminStyles as S } from '@/components/admin/admin-shared'

function SignupSparkline({ days }: { days: { date: string; count: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.count))
  return (
    <div
      title="Signups per day"
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        gap: '2px',
        height: 28,
        width: '100%',
      }}
    >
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

export function AdminOverviewHome() {
  const {
    data,
    loading,
    error,
    ensureOverview,
    growthDetailLoaded,
    growthDetailLoading,
    loadGrowthDetail,
  } = useAdminOverview()
  const [growthOpen, setGrowthOpen] = useState(false)

  useEffect(() => {
    void ensureOverview()
  }, [ensureOverview])

  const rowLabel: CSSProperties = {
    fontFamily: 'var(--font-lora), serif',
    fontSize: '0.55rem',
    color: 'rgba(255,255,255,0.28)',
    textTransform: 'uppercase',
    letterSpacing: '1.5px',
    marginBottom: '10px',
  }

  const gridStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
    gap: '12px',
  }

  const renderStatCard = (card: {
    key: string
    label: string
    value: string | number
    warn?: boolean
    href: string
  }) => (
    <Link
      key={card.key}
      href={card.href}
      style={{
        ...S.card,
        marginBottom: 0,
        textAlign: 'left',
        textDecoration: 'none',
        color: 'inherit',
        display: 'block',
      }}
    >
      <p
        style={{
          fontFamily: 'var(--font-lora), serif',
          fontSize: '1.5rem',
          color: card.warn ? '#ff6060' : 'var(--gold)',
          fontWeight: 700,
          marginBottom: '8px',
        }}
      >
        {card.value}
      </p>
      <p
        style={{
          fontFamily: 'var(--font-lora), serif',
          fontSize: '0.55rem',
          color: 'rgba(255,255,255,0.35)',
          textTransform: 'uppercase',
          letterSpacing: '1px',
          lineHeight: 1.4,
        }}
      >
        {card.label}
      </p>
    </Link>
  )

  if (loading && !data) {
    return (
      <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.35)', textAlign: 'center', padding: '48px 0' }}>
        Loading overview…
      </p>
    )
  }

  if (error && !data) {
    return (
      <p style={{ fontFamily: 'var(--font-lora), serif', color: '#ff6060', fontSize: '0.85rem', padding: '24px 0' }}>
        {error}
      </p>
    )
  }

  if (!data) return null

  const queueCards = [
    data.pendingReports > 0
      ? { key: 'reports', label: 'Pending reports', value: data.pendingReports, warn: true, href: '/admin/reports' }
      : null,
    data.pendingArtistApps > 0
      ? { key: 'apps', label: 'Pending artist apps', value: data.pendingArtistApps, warn: true, href: '/admin/artists' }
      : null,
  ].filter(Boolean) as { key: string; label: string; value: number; warn: boolean; href: string }[]

  const statCards = [
    { key: 'flagged', label: 'Flagged posts', value: data.flaggedPosts, warn: data.flaggedPosts > 0, href: '/admin/posts' },
    { key: 'hidden', label: 'Hidden posts', value: data.hiddenPosts, href: '/admin/posts' },
    { key: 'songs', label: 'Live songs', value: data.liveSongs, href: '/admin/catalog' },
    { key: 'approved', label: 'Approved artists', value: data.approvedArtists, href: '/admin/artists' },
    {
      key: 'artists',
      label: 'Artists needing attention',
      value: data.artistsNeedingAttention,
      warn: data.artistsNeedingAttention > 0,
      href: '/admin/artists',
    },
  ]

  const toggleGrowth = () => {
    const next = !growthOpen
    setGrowthOpen(next)
    if (next && !growthDetailLoaded) void loadGrowthDetail()
  }

  const showSparkline =
    growthDetailLoaded && data.growth.signupsByDay.some((d) => d.count > 0)

  return (
    <div>
      <AdminSectionHeader
        title="Overview"
        description="Queues that need action, platform counts, and growth metrics."
        showBackOnMobile={false}
      />

      <div className="admin-launcher-list-desktop-hide" style={{ marginBottom: '28px' }}>
        <p style={rowLabel}>Sections</p>
        {ADMIN_NAV_ITEMS.filter((item) => item.key !== 'home').map((item) => (
          <AdminLauncherCard
            key={item.key}
            href={item.href}
            label={item.label}
            purpose={item.purpose}
            badge={item.badgeFromOverview?.(data)}
            warn={item.key === 'reports' || item.key === 'artists'}
          />
        ))}
      </div>

      {queueCards.length > 0 ? (
        <div style={{ marginBottom: '28px' }}>
          <p style={rowLabel}>Needs attention</p>
          <div style={gridStyle}>{queueCards.map(renderStatCard)}</div>
        </div>
      ) : null}

      <div style={{ marginBottom: '28px' }}>
        <p style={rowLabel}>Platform</p>
        <div style={gridStyle}>{statCards.map(renderStatCard)}</div>
      </div>

      <div>
        <p style={rowLabel}>Growth</p>
        <button
          type="button"
          onClick={toggleGrowth}
          style={{
            ...S.card,
            marginBottom: 0,
            width: '100%',
            textAlign: 'left',
            cursor: 'pointer',
            font: 'inherit',
            color: 'inherit',
          }}
        >
          <p style={{
            fontFamily: 'var(--font-lora), serif',
            fontSize: '0.55rem',
            color: 'rgba(255,255,255,0.35)',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            marginBottom: '8px',
          }}>
            {growthOpen ? 'Hide growth detail' : 'Show growth detail'}
          </p>
          {!growthOpen ? (
            <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.72rem', color: 'rgba(255,255,255,0.4)', margin: 0 }}>
              {data.growth.signupsTotal} total signups · tap to load daily chart
            </p>
          ) : growthDetailLoading ? (
            <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.72rem', color: 'rgba(255,255,255,0.35)', margin: 0 }}>
              Loading daily signups…
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
              <div>
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '1.5rem', color: 'var(--gold)',
                  fontWeight: 700, marginBottom: '6px',
                }}>
                  {data.growth.signupsTotal}
                </p>
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.35)',
                  textTransform: 'uppercase', letterSpacing: '1px', lineHeight: 1.4, marginBottom: '10px',
                }}>
                  Total signups
                </p>
                {showSparkline ? <SignupSparkline days={data.growth.signupsByDay} /> : null}
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '0.5rem', color: 'rgba(255,255,255,0.25)',
                  marginTop: '8px', letterSpacing: '0.5px',
                }}>
                  Last {data.growth.windowDays} days · {data.growth.timezone.replace('_', ' ')}
                </p>
              </div>
              <div>
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '1.5rem', color: 'var(--gold)',
                  fontWeight: 700, marginBottom: '6px',
                }}>
                  {data.growth.postsActive}
                </p>
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.35)',
                  textTransform: 'uppercase', letterSpacing: '1px', lineHeight: 1.4, marginBottom: '6px',
                }}>
                  Posts
                </p>
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.28)',
                  lineHeight: 1.4,
                }}>
                  {data.growth.postsActive} active · {data.growth.postsAll} total
                </p>
              </div>
              <div>
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '1.5rem', color: 'var(--gold)',
                  fontWeight: 700, marginBottom: '6px',
                }}>
                  {data.growth.lyricBacksActive}
                </p>
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.35)',
                  textTransform: 'uppercase', letterSpacing: '1px', lineHeight: 1.4, marginBottom: '6px',
                }}>
                  Lyric backs
                </p>
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.28)',
                  lineHeight: 1.4,
                }}>
                  {data.growth.lyricBacksActive} active · {data.growth.lyricBacksAll} total
                </p>
              </div>
            </div>
          )}
        </button>
      </div>

      <style>{`
        @media (min-width: 801px) {
          .admin-launcher-list-desktop-hide { display: none; }
        }
      `}</style>
    </div>
  )
}