'use client'

import type { CSSProperties } from 'react'
import { FeedContentTabBar } from '@/components/feed-content-tab-bar'

/**
 * Branded loading silhouettes for primary surfaces.
 * Opacity pulse only (no layout animation) — matches catalog-grid feel.
 * Inline styles + CSS variables; not the Tailwind shadcn Skeleton.
 */

const font = 'var(--font-lora), serif'

const pulseKeyframes = `
@keyframes margoSkeletonPulse {
  0%, 100% { opacity: 0.35; }
  50% { opacity: 0.75; }
}
`

function PulseStyle() {
  return <style>{pulseKeyframes}</style>
}

function bone(
  extra: CSSProperties,
  delayMs = 0,
): CSSProperties {
  return {
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.06)',
    animation: `margoSkeletonPulse 1.4s ease-in-out ${delayMs}ms infinite`,
    ...extra,
  }
}

function feedTabBones() {
  return (
    <div className="margo-feed-content-tab-bar margo-skeleton-bone-row" aria-hidden style={{ pointerEvents: 'none' }}>
      {['Lyrics', 'Memories', 'Shorts'].map((label, i) => (
        <span
          key={label}
          className="margo-skeleton-bone"
          style={bone({ flex: 1, height: 36, borderRadius: 8, border: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }, i * 40)}
        >
          <span style={{ opacity: 0, fontSize: 13 }}>{label}</span>
        </span>
      ))}
    </div>
  )
}

/** @deprecated Prefer FeedPostSkeletonList in pane body — chrome is never skeletonized. */
export function FeedPageSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      style={{
        maxWidth: 'var(--margo-feed-max-width, 720px)',
        margin: '0 auto',
        paddingTop: 12,
        paddingLeft: 16,
        paddingRight: 16,
        paddingBottom: 'var(--margo-page-padding-bottom)',
      }}
    >
      <FeedPostSkeletonList count={count} />
    </div>
  )
}

/** Marketing landing shell — matches StageLandingPage landmarks. */
export function LandingPageSkeleton() {
  return (
    <div className="margo-landing-page-shell margo-skeleton-pulse-scope" style={{ minHeight: '100dvh', background: 'var(--bg)' }}>
      <PulseStyle />
      <nav className="margo-landing-nav" aria-hidden>
        <div className="margo-skeleton-bone" style={bone({ width: 120, height: 36, borderRadius: 10, border: 'none' }, 0)} />
        <div className="margo-skeleton-bone" style={bone({ width: 72, height: 32, borderRadius: 999, border: 'none' }, 60)} />
      </nav>
      <div className="margo-landing-hero-anchor">
        <section className="margo-stage-zone">
          <div className="margo-stage-hero margo-stage-hero--ssr" style={{ alignItems: 'center' }}>
            <div style={bone({ width: 'min(280px, 72vw)', height: 48, borderRadius: 12, border: 'none', marginBottom: 12 }, 100)} />
            <div style={bone({ width: 'min(320px, 86vw)', height: 14, borderRadius: 6, border: 'none', marginBottom: 24 }, 140)} />
            <div style={bone({ width: 'min(360px, 92vw)', height: 44, borderRadius: 999, border: 'none' }, 180)} />
          </div>
        </section>
      </div>
    </div>
  )
}

/** Feed → Memories tab grid (2-up phone, 3-up tablet+). */
export function FeedMemoriesGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="margo-feed-memories-grid margo-skeleton-pulse-scope" aria-hidden>
      <PulseStyle />
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="margo-feed-memory-grid-tile margo-feed-memory-grid-tile--skeleton">
          <div className="margo-feed-memory-grid-tile__art" style={bone({ width: '100%', aspectRatio: '4/5', borderRadius: 12, border: 'none' }, i * 50)} />
          <div style={bone({ width: '72%', height: 10, borderRadius: 4, border: 'none', marginTop: 8 }, i * 50 + 20)} />
        </div>
      ))}
    </div>
  )
}

function ShimmerBone({ style }: { style: CSSProperties }) {
  return <span className="margo-skeleton-shimmer" aria-hidden style={style} />
}

/** Feed-shaped post cards — layout-matched to margo-post-card (no fake chrome). */
export function FeedPostSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="margo-feed-post-list" aria-busy>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className={[
            'margo-feed-lyrics-skeleton__card',
            'margo-feed-lyrics-skeleton__card--portrait',
          ].join(' ')}
        >
          <ShimmerBone
            style={{
              position: 'absolute',
              left: 12,
              top: -14,
              width: 66,
              height: 82,
              borderRadius: 14,
              zIndex: 1,
            }}
          />
          <div
            className="margo-post-card__header margo-post-card__header--portrait"
            style={{
              marginBottom: 10,
              minHeight: 48,
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 10,
              alignItems: 'center',
              paddingTop: 8,
            }}
          >
            <ShimmerBone style={{ width: 84, height: 34, borderRadius: 999 }} />
            <ShimmerBone style={{ width: 48, height: 48, borderRadius: '50%' }} />
          </div>
          <div className="margo-post-card__lyric-zone">
            <ShimmerBone style={{ height: 26, width: '85%', borderRadius: 4, margin: '40px 0 24px' }} />
            <ShimmerBone style={{ height: 14, width: '30%', borderRadius: 4 }} />
          </div>
          <div className="margo-post-card__song-block" style={{ marginTop: 12 }}>
            <div className="margo-post-card__song-row-shell">
              <div className="margo-post-card__song-row">
                <ShimmerBone style={{ width: 40, height: 40, borderRadius: 8, flexShrink: 0 }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <ShimmerBone style={{ height: 10, width: '55%', borderRadius: 4 }} />
                  <ShimmerBone style={{ height: 8, width: '35%', borderRadius: 4 }} />
                </div>
                <ShimmerBone style={{ width: 44, height: 44, borderRadius: '50%', flexShrink: 0 }} />
              </div>
            </div>
          </div>
          <div
            className="margo-feed-actions"
            style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}
          >
            {[0, 1, 2, 3].map((j) => (
              <ShimmerBone key={j} style={{ height: 44, borderRadius: 8 }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Primary-tab paint — real Feed chrome, body shimmer only. */
export function FeedPrimaryPaintSkeleton() {
  return (
    <div
      className="margo-feed-page-root"
      style={{
        minHeight: '100dvh',
        background: 'var(--bg)',
        position: 'relative',
        overflowX: 'hidden',
      }}
    >
      <FeedContentTabBar active="lyrics" onChange={() => {}} shortsAvailable />
      <div className="margo-feed-subtab-stack">
        <main
          className="margo-feed-column margo-feed-subtab-pane margo-feed-subtab-pane--active"
          data-margo-feed-subtab="lyrics"
          data-margo-feed-subtab-pane-active="1"
          style={{
            paddingLeft: 16,
            paddingRight: 16,
            paddingBottom: 'var(--margo-page-padding-bottom)',
          }}
        >
          <FeedPostSkeletonList count={4} />
        </main>
      </div>
    </div>
  )
}

export type AppLayoutLoadingSurface = 'feed' | 'discover' | 'auth'

/** Auth handoff / callback / branded hold — layout-shaped, no gold ring. */
export function AppLayoutLoadingSkeleton({
  surface = 'feed',
  label = 'Loading',
  compact = false,
}: {
  surface?: AppLayoutLoadingSurface
  label?: string
  /** Sheet-sized (auth confirm) vs full viewport. */
  compact?: boolean
}) {
  const chromeSurface = surface === 'discover' ? 'discover' : 'feed'
  return (
    <div
      className="margo-app-loading-shell"
      role="status"
      aria-live="polite"
      style={compact ? { minHeight: '220px', borderRadius: 16 } : undefined}
    >
      <span className="margo-app-loading-shell__label">{label}</span>
      {!compact ? (
        <div className="margo-app-loading-shell__nav" aria-hidden>
          <span className="margo-app-loading-shell__nav-mark" />
          <span className="margo-app-loading-shell__nav-slot" />
        </div>
      ) : null}
      {chromeSurface === 'feed' && surface !== 'feed' ? (
        <div className="margo-app-loading-shell__feed-tabs" aria-hidden>
          {['Lyrics', 'Memories', 'Shorts'].map((t) => (
            <span key={t} />
          ))}
        </div>
      ) : chromeSurface === 'discover' ? (
        <div className="margo-app-loading-shell__discover-chips" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} />
          ))}
        </div>
      ) : null}
      <div className="margo-app-loading-shell__body" style={{ paddingTop: compact ? 12 : 8 }}>
        {chromeSurface === 'discover' ? (
          <DiscoverPageSkeleton includeChrome={false} />
        ) : (
          <FeedPostSkeletonList count={compact ? 2 : 3} />
        )}
      </div>
    </div>
  )
}

/** Discover: artwork tiles + moment-row bars. */
export function DiscoverPageSkeleton({ includeChrome = true }: { includeChrome?: boolean } = {}) {
  return (
    <div style={{ padding: includeChrome ? '8px 0 40px' : '0 0 40px' }}>
      <PulseStyle />
      {includeChrome ? (
        <div className="margo-app-loading-shell__discover-chips" style={{ borderBottom: 'none', paddingLeft: 0, minHeight: 40, marginBottom: 12 }} aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <ShimmerBone key={i} style={{ width: 56, height: 32, borderRadius: 999, flexShrink: 0 }} />
          ))}
        </div>
      ) : null}
      <div style={{ marginBottom: 28 }}>
        <div style={bone({ height: 10, width: 100, borderRadius: 4, border: 'none', marginBottom: 14 }, 0)} />
        <div style={{ display: 'flex', gap: 12, overflow: 'hidden' }}>
          {Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              style={bone({
                flexShrink: 0,
                width: 160,
                height: 72,
                borderRadius: 12,
              }, i * 70)}
            />
          ))}
        </div>
      </div>
      <div style={{ marginBottom: 28 }}>
        <div style={bone({ height: 10, width: 88, borderRadius: 4, border: 'none', marginBottom: 14 }, 80)} />
        <div style={{ display: 'flex', gap: 12, overflow: 'hidden' }}>
          {Array.from({ length: 5 }, (_, i) => (
            <div
              key={i}
              style={bone({
                flexShrink: 0,
                width: 120,
                height: 120,
                borderRadius: 10,
              }, 100 + i * 60)}
            />
          ))}
        </div>
      </div>
      <div>
        <div style={bone({ height: 10, width: 72, borderRadius: 4, border: 'none', marginBottom: 14 }, 160)} />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
            gap: 16,
          }}
        >
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i}>
              <div style={bone({ aspectRatio: '1', width: '100%', borderRadius: 10, marginBottom: 8 }, 180 + i * 50)} />
              <div style={bone({ height: 10, width: '80%', borderRadius: 4, border: 'none', marginBottom: 6 }, 200 + i * 50)} />
              <div style={bone({ height: 8, width: '55%', borderRadius: 4, border: 'none' }, 220 + i * 50)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Search results: cover/avatar + two text lines. */
export function SearchRowSkeletonList({ count = 5 }: { count?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '24px' }} aria-hidden>
      <PulseStyle />
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            padding: '12px 14px',
            borderRadius: '12px',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={bone({
            width: 48,
            height: 48,
            borderRadius: i % 2 === 0 ? 8 : '50%',
            border: 'none',
            flexShrink: 0,
          }, i * 50)} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={bone({ height: 12, width: i % 2 === 0 ? '62%' : '48%', borderRadius: 4, border: 'none' }, i * 50 + 30)} />
            <div style={bone({ height: 9, width: '34%', borderRadius: 4, border: 'none' }, i * 50 + 60)} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Alerts: avatar + two text lines. */
export function NotificationRowSkeletonList({ count = 6 }: { count?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <PulseStyle />
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '14px 4px',
            minHeight: 'var(--margo-touch-min)',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div style={bone({ width: 40, height: 40, borderRadius: '50%', border: 'none', flexShrink: 0 }, i * 50)} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={bone({ height: 11, width: '72%', borderRadius: 4, border: 'none' }, i * 50 + 30)} />
            <div style={bone({ height: 9, width: '40%', borderRadius: 4, border: 'none' }, i * 50 + 60)} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Profile shell: portrait column + signature + tab strip (matches margo-profile-page). */
export function ProfilePageSkeleton() {
  return (
    <main className="margo-profile-page" style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <PulseStyle />
      <div className="margo-profile-shell">
        <div className="margo-profile-shell__left">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
            <div style={bone({ width: 64, height: 64, borderRadius: 18, border: 'none', flexShrink: 0 }, 0)} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, flex: 1 }}>
              <div style={bone({ height: 20, width: 120, borderRadius: 4, border: 'none' }, 40)} />
              <div style={bone({ height: 13, width: 88, borderRadius: 4, border: 'none' }, 80)} />
              <div style={bone({ height: 11, width: 72, borderRadius: 4, border: 'none' }, 100)} />
            </div>
          </div>
          <div style={bone({ height: 14, width: '92%', borderRadius: 4, border: 'none', marginBottom: 12 }, 110)} />
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginBottom: 12 }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={bone({ width: 48, height: 32, borderRadius: 4, border: 'none' }, 120 + i * 20)} />
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={bone({ width: i > 1 ? 44 : 88, height: 36, borderRadius: 10, border: 'none' }, 180 + i * 25)} />
            ))}
          </div>
          <div style={bone({ height: 52, width: '100%', borderRadius: 12, border: 'none', marginBottom: 12 }, 260)} />
        </div>
        <div className="margo-profile-shell__right">
          <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} style={bone({ width: 52, height: 52, borderRadius: 12, border: 'none' }, 300 + i * 40)} />
            ))}
          </div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            {['Lyrics', 'Reposts', 'Backs'].map((_, i) => (
              <div key={i} style={bone({ height: 10, width: 56, borderRadius: 4, border: 'none' }, 420 + i * 30)} />
            ))}
          </div>
          <div style={bone({ height: 120, width: '100%', borderRadius: 16, border: 'none' }, 520)} />
        </div>
      </div>
    </main>
  )
}

/** First-visit optimistic tab — shown until the route commits and seeds keepalive. */
/** Edit profile form — matches /profile/edit chrome (no spinner flash). */
export function EditProfilePageSkeleton() {
  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg)' }} data-margo-edit-profile-page-skeleton="1">
      <div style={{
        paddingTop: 'calc(var(--nav-height, 72px) + 8px)',
        paddingBottom: 'var(--margo-page-padding-bottom)',
        paddingLeft: '20px',
        paddingRight: '20px',
      }}>
        <div style={{ maxWidth: '560px', margin: '0 auto' }}>
          <PulseStyle />
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: 'var(--margo-touch-min)',
            marginBottom: '12px',
          }}>
            <div style={bone({ height: 12, width: 100, borderRadius: 4, border: 'none' })} />
            <div style={bone({ height: 12, width: 48, borderRadius: 4, border: 'none' }, 40)} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <div style={bone({ width: 96, height: 96, borderRadius: '50%', border: 'none' }, 60)} />
            </div>
            <div>
              <div style={bone({ height: 10, width: 56, borderRadius: 4, border: 'none', marginBottom: 8 }, 80)} />
              <div style={bone({ height: 120, width: '100%', borderRadius: 16, border: 'none' }, 100)} />
            </div>
            {[0, 1, 2].map((i) => (
              <div key={i}>
                <div style={bone({ height: 10, width: 72, borderRadius: 4, border: 'none', marginBottom: 8 }, 120 + i * 40)} />
                <div style={bone({ height: 44, width: '100%', borderRadius: 12, border: 'none' }, 140 + i * 40)} />
              </div>
            ))}
            <div>
              <div style={bone({ height: 10, width: 80, borderRadius: 4, border: 'none', marginBottom: 8 }, 260)} />
              <div style={bone({ height: 72, width: '100%', borderRadius: 12, border: 'none', marginBottom: 12 }, 280)} />
              <div style={bone({ height: 44, width: '100%', borderRadius: 12, border: 'none' }, 300)} />
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              minHeight: 'var(--margo-touch-min)',
            }}>
              <div style={bone({ height: 10, width: 64, borderRadius: 4, border: 'none' }, 320)} />
              <div style={bone({ width: 52, height: 30, borderRadius: 20, border: 'none' }, 340)} />
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

/** Visitor open: real profile flow shell with identity + stat placeholders (not full-screen blackout). */
export function ProfileVisitorShellSkeleton() {
  const statLabels = ['posts', 'fans', 'following', 'lyrics'] as const
  return (
    <div className="margo-profile-flow-root">
      <div className="margo-profile-page" style={{ minHeight: '100vh', background: 'var(--bg)' }}>
        <div className="margo-profile-shell">
          <div className="margo-profile-shell__left">
            <div className="margo-profile-block--identity-surface">
              <ProfileSurfaceIdentitySkeleton />
            </div>
            <div className="margo-profile-block--stats">
              <div className="margo-profile-stats" aria-busy="true" aria-label="Loading profile stats">
                {statLabels.map((label) => (
                  <span key={label} className="margo-profile-stat">
                    <span
                      className="margo-profile-stat__value margo-profile-stat__value--skeleton margo-skeleton-shimmer"
                      aria-hidden
                    />
                    <span className="margo-profile-stat__label">{label}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Identity row while visitor social flags resolve (same 64 avatar + name stack). */
export function ProfileSurfaceIdentitySkeleton() {
  return (
    <div
      className="margo-profile-surface-identity"
      style={{ display: 'flex', alignItems: 'flex-start', gap: 12, width: '100%' }}
      aria-hidden
    >
      <PulseStyle />
      <div style={bone({ width: 64, height: 64, borderRadius: 18, border: 'none', flexShrink: 0 })} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, flex: 1 }}>
        <div style={bone({ height: 20, width: 120, borderRadius: 4, border: 'none' }, 40)} />
        <div style={bone({ height: 13, width: 88, borderRadius: 4, border: 'none' }, 80)} />
        <div style={bone({ height: 11, width: 72, borderRadius: 4, border: 'none' }, 100)} />
      </div>
    </div>
  )
}

/** @deprecated use ProfileSurfaceIdentitySkeleton for header identity */
export function ProfileSocialActionsSkeleton() {
  return <ProfileSurfaceIdentitySkeleton />
}

/** Account settings — depth page shell (no copy, no logo). */
export function SettingsPageSkeleton() {
  return (
    <main
      style={{ minHeight: '100vh', background: 'var(--bg)' }}
      data-margo-settings-page-skeleton="1"
    >
      <div style={{
        maxWidth: 640,
        margin: '0 auto',
        padding: 'calc(var(--nav-height, 72px) + 12px) 20px var(--margo-page-padding-bottom)',
        boxSizing: 'border-box',
      }}>
        <PulseStyle />
        <div style={bone({ height: 28, width: '52%', borderRadius: 6, border: 'none', marginBottom: 24 }, 0)} />
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ marginBottom: 20 }}>
            <div style={bone({ height: 14, width: 96, borderRadius: 4, border: 'none', marginBottom: 12 }, 40 + i * 60)} />
            <div style={bone({ height: 64, width: '100%', borderRadius: 12, border: 'none' }, 60 + i * 60)} />
          </div>
        ))}
        <div style={bone({ height: 44, width: '100%', borderRadius: 12, border: 'none' }, 260)} />
      </div>
    </main>
  )
}

/** Artist studio dashboard — header + poster grid silhouette. */
export function StudioPageSkeleton() {
  return (
    <main
      style={{ minHeight: '100vh', background: 'var(--bg)' }}
      data-margo-studio-page-skeleton="1"
    >
      <div style={{
        maxWidth: 860,
        margin: '0 auto',
        padding: 'calc(var(--nav-height, 72px) + 12px) 20px var(--margo-page-padding-bottom)',
        boxSizing: 'border-box',
      }}>
        <PulseStyle />
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 28 }}>
          <div style={{ flex: 1 }}>
            <div style={bone({ height: 10, width: 48, borderRadius: 4, border: 'none', marginBottom: 8 }, 0)} />
            <div style={bone({ height: 26, width: 120, borderRadius: 6, border: 'none' }, 20)} />
          </div>
          <div style={bone({ height: 36, width: 96, borderRadius: 999, border: 'none' }, 40)} />
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
          gap: 16,
        }}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} style={bone({ width: '100%', aspectRatio: '4/5', borderRadius: 14, border: 'none' }, i * 35)} />
          ))}
        </div>
      </div>
    </main>
  )
}

/** Inbox / notifications / library shape while a Hub tile route is committing. */
export function HubDeepNavSkeleton({ href }: { href: string }) {
  const path = href.split('?')[0]
  if (path === '/settings') return <SettingsPageSkeleton />
  if (path === '/studio') return <StudioPageSkeleton />
  if (path === '/profile/edit') return <EditProfilePageSkeleton />
  const title =
    path === '/messages'
      ? 'Messages'
      : path === '/notifications'
        ? 'Notifications'
        : path.startsWith('/library')
          ? 'Music Library'
          : ''
  return (
    <main
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        padding: 'calc(var(--nav-height, 72px) + 12px) 20px var(--margo-page-padding-bottom)',
        boxSizing: 'border-box',
      }}
      data-margo-hub-deep-nav-skeleton={path}
    >
      <PulseStyle />
      {title ? (
        <div style={bone({ height: 12, width: 120, borderRadius: 4, border: 'none', marginBottom: 20 })} />
      ) : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 560, margin: '0 auto' }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 0',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <div style={bone({ width: 44, height: 44, borderRadius: '50%', border: 'none', flexShrink: 0 }, i * 50)} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={bone({ height: 10, width: '45%', borderRadius: 4, border: 'none' }, i * 50 + 20)} />
              <div style={bone({ height: 8, width: '72%', borderRadius: 4, border: 'none' }, i * 50 + 40)} />
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}

export function MemoryDetailPageSkeleton() {
  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg)', padding: 'calc(var(--nav-height, 72px) + 12px) 20px var(--margo-page-padding-bottom)', maxWidth: 1120, margin: '0 auto' }}>
      <PulseStyle />
      <div style={bone({ width: '100%', maxWidth: 420, aspectRatio: '4/5', borderRadius: 16, border: 'none', marginBottom: 16 }, 0)} />
      <div style={bone({ height: 14, width: '62%', borderRadius: 6, border: 'none', marginBottom: 10 }, 40)} />
      <div style={bone({ height: 12, width: '88%', borderRadius: 6, border: 'none', marginBottom: 8 }, 80)} />
      <div style={bone({ height: 12, width: '72%', borderRadius: 6, border: 'none' }, 120)} />
    </main>
  )
}

export function PrimaryTabPaneSkeleton({
  tab,
}: {
  tab: 'feed' | 'discover' | 'compose' | 'you'
}) {
  if (tab === 'you') {
    return <ProfilePageSkeleton />
  }
  if (tab === 'feed') {
    return <FeedPrimaryPaintSkeleton />
  }
  const surface = tab === 'discover' ? 'discover' : 'feed'
  return (
    <AppLayoutLoadingSkeleton
      surface={surface}
      label={tab === 'compose' ? 'Loading compose' : 'Loading discover'}
    />
  )
}
