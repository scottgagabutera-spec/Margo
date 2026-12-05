'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { BackButton } from '@/components/back-button'
import { ArtistBadge } from '@/components/artist-badge'
import { MargoFollowButton } from '@/components/margo-follow-button'
import { MargoMenuSheet } from '@/components/margo-menu-sheet'
import { NotificationRowSkeletonList } from '@/components/margo-skeletons'
import { PendingNavLink } from '@/components/pending-nav-link'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { TYPE, UI_FONT } from '@/lib/fonts'
import {
  fetchProfileFollowList,
  type FollowListKind,
  type FollowListPerson,
  type FollowListResult,
} from '@/lib/profile-follow-list'
import { createClient } from '@/lib/supabase/client'

const font = UI_FONT
const supabase = createClient()
const SEARCH_DEBOUNCE_MS = 250

export function ProfileFollowListPage({
  username,
  kind,
}: {
  username: string
  kind: FollowListKind
}) {
  const [result, setResult] = useState<FollowListResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [searchDraft, setSearchDraft] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchAvailable, setSearchAvailable] = useState(true)
  const [tabCounts, setTabCounts] = useState({ followers: 0, following: 0 })
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set())
  const [unfollowTarget, setUnfollowTarget] = useState<FollowListPerson | null>(null)
  const [unfollowBusy, setUnfollowBusy] = useState(false)
  const itemsLenRef = useRef(0)
  const loadMoreRef = useRef<HTMLDivElement>(null)
  const { user } = useAuthGate()

  useEffect(() => {
    const t = window.setTimeout(() => setSearchQuery(searchDraft.trim()), SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(t)
  }, [searchDraft])

  useEffect(() => {
    let active = true
    void Promise.all([
      fetchProfileFollowList(username, 'followers', { limit: 1, offset: 0 }),
      fetchProfileFollowList(username, 'following', { limit: 1, offset: 0 }),
    ]).then(([f, g]) => {
      if (!active) return
      setTabCounts({
        followers: f.ok ? f.total : 0,
        following: g.ok ? g.total : 0,
      })
    })
    return () => { active = false }
  }, [username])

  const fetchAndMerge = useCallback(
    async (offset: number, append: boolean) => {
      if (offset === 0) {
        setLoading(true)
        setLoadError(null)
      } else setLoadingMore(true)
      const next = await fetchProfileFollowList(username, kind, {
        search: searchAvailable ? searchQuery || undefined : undefined,
        offset,
      })
      if (!next.ok && !append) {
        setLoadError(next.error === 'unavailable' ? 'Could not load this list.' : next.error)
        setResult(next)
        setLoading(false)
        setLoadingMore(false)
        return
      }
      if (next.ok) {
        setSearchAvailable(next.searchAvailable)
        setLoadError(null)
      }
      setResult((prev) => {
        if (!append || !prev?.ok || !next.ok) return next
        const seen = new Set(prev.items.map((p) => p.id))
        const merged = [...prev.items]
        for (const row of next.items) {
          if (!seen.has(row.id)) merged.push(row)
        }
        return { ...next, items: merged }
      })
      setLoading(false)
      setLoadingMore(false)
    },
    [username, kind, searchQuery, searchAvailable],
  )

  useEffect(() => {
    void fetchAndMerge(0, false)
  }, [fetchAndMerge])

  useEffect(() => {
    if (result?.ok) itemsLenRef.current = result.items.length
  }, [result])

  useEffect(() => {
    if (!user?.id || !result?.ok || result.items.length === 0) {
      setFollowingIds(new Set())
      return
    }
    const ids = result.items.map((p) => p.id)
    let active = true
    void supabase
      .from('follows')
      .select('followee_id')
      .eq('follower_id', user.id)
      .eq('status', 'accepted')
      .in('followee_id', ids)
      .then(({ data }) => {
        if (!active) return
        setFollowingIds(new Set((data ?? []).map((r) => r.followee_id)))
      })
    return () => { active = false }
  }, [user?.id, result])

  useEffect(() => {
    const el = loadMoreRef.current
    if (!el || !result?.ok) return
    if (result.items.length >= result.total) return
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingMore && !loading) {
          void fetchAndMerge(itemsLenRef.current, true)
        }
      },
      { rootMargin: '120px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [result, loadingMore, loading, fetchAndMerge])

  const hostHandle = result && 'username' in result && result.username ? result.username : username

  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <div className="margo-profile-follow-list" style={{ maxWidth: 560, margin: '0 auto', padding: 'calc(var(--nav-height, 72px) + 8px) 16px var(--margo-page-padding-bottom)' }}>
        <header className="margo-profile-follow-list__header">
          <BackButton fallbackHref={`/profile/${hostHandle}`} variant="chrome" label="Back to profile" />
          <p className="margo-profile-follow-list__center">@{hostHandle}</p>
          <span style={{ width: 44 }} aria-hidden />
        </header>

        <nav className="margo-profile-follow-list__tabs" aria-label="Follow lists">
          <FollowTab
            href={`/profile/${hostHandle}/followers`}
            active={kind === 'followers'}
            label="Followers"
            count={tabCounts.followers}
          />
          <FollowTab
            href={`/profile/${hostHandle}/following`}
            active={kind === 'following'}
            label="Following"
            count={tabCounts.following}
          />
        </nav>

        <FollowSearchBar
          value={searchDraft}
          onChange={setSearchDraft}
          onCancel={() => { setSearchDraft(''); setSearchQuery('') }}
          disabled={!searchAvailable}
          unavailable={!searchAvailable}
          placeholder={searchAvailable ? 'Search' : 'Search is not available yet'}
        />

        {loading && <NotificationRowSkeletonList count={5} />}

        {loadError && !loading ? (
          <FollowListErrorRetry message={loadError} onRetry={() => void fetchAndMerge(0, false)} />
        ) : null}

        {!loading && !loadError && result && !result.ok && result.error === 'not_found' && (
          <FollowEmpty>No one here by that name.</FollowEmpty>
        )}
        {!loading && !loadError && result && !result.ok && result.error === 'private_profile' && (
          <FollowEmpty>This account is private.</FollowEmpty>
        )}
        {!loading && !loadError && result && !result.ok && result.error === 'lists_private' && (
          <FollowEmpty>They keep this list private.</FollowEmpty>
        )}

        {!loading && !loadError && result?.ok && result.items.length === 0 && (
          <FollowEmpty>{kind === 'followers' ? 'No one here yet.' : 'Not following anyone yet.'}</FollowEmpty>
        )}

        {!loading && !loadError && result?.ok && result.items.length > 0 && (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {result.items.map((person) => (
              <FollowRow
                key={person.id}
                person={person}
                following={followingIds.has(person.id)}
                onUnfollowRequest={() => setUnfollowTarget(person)}
                onFollowed={(id) => setFollowingIds((prev) => new Set(prev).add(id))}
              />
            ))}
          </ul>
        )}
        <div ref={loadMoreRef} aria-hidden style={{ height: 1 }} />
      </div>

      {unfollowTarget ? (
        <MargoMenuSheet
          variant="confirm"
          presentation="confirm"
          open={!!unfollowTarget}
          onOpenChange={(open) => { if (!open && !unfollowBusy) setUnfollowTarget(null) }}
          title={`Unfollow @${unfollowTarget.username}?`}
          primaryLabel="Unfollow"
          primaryBusy={unfollowBusy}
          onPrimary={async () => {
            if (!user?.id || !unfollowTarget) return
            setUnfollowBusy(true)
            try {
              await supabase
                .from('follows')
                .delete()
                .eq('follower_id', user.id)
                .eq('followee_id', unfollowTarget.id)
              setFollowingIds((prev) => {
                const next = new Set(prev)
                next.delete(unfollowTarget.id)
                return next
              })
              setUnfollowTarget(null)
            } finally {
              setUnfollowBusy(false)
            }
          }}
        />
      ) : null}
    </main>
  )
}

function FollowTab({
  href,
  active,
  label,
  count,
}: {
  href: string
  active: boolean
  label: string
  count: number
}) {
  return (
    <Link
      href={href}
      className={active ? 'margo-profile-follow-list__tab--active' : 'margo-profile-follow-list__tab'}
      aria-current={active ? 'page' : undefined}
    >
      {label}
      <span className="margo-profile-follow-list__tab-count">{count}</span>
    </Link>
  )
}

function FollowEmpty({ children }: { children: ReactNode }) {
  return <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-secondary)' }}>{children}</p>
}

function FollowListErrorRetry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div style={{ textAlign: 'center', padding: '24px 0' }}>
      <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-secondary)', marginBottom: 12 }}>{message}</p>
      <button type="button" className="margo-btn margo-btn--secondary" onClick={onRetry}>Retry</button>
    </div>
  )
}

function FollowSearchBar({
  value,
  onChange,
  onCancel,
  disabled,
  unavailable,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  onCancel: () => void
  disabled?: boolean
  unavailable?: boolean
  placeholder: string
}) {
  const [focused, setFocused] = useState(false)
  const showCancel = !unavailable && (focused || value.length > 0)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <input
        type="search"
        value={value}
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label="Search this list"
        style={{
          flex: 1,
          height: 40,
          borderRadius: 10,
          border: '1px solid var(--border-hi)',
          background: unavailable ? 'var(--bg)' : 'var(--surface)',
          color: unavailable ? 'var(--text-muted)' : 'var(--text)',
          fontFamily: font,
          fontSize: TYPE.secondary,
          padding: '0 12px',
          opacity: unavailable ? 0.55 : 1,
        }}
      />
      {showCancel ? (
        <button
          type="button"
          onClick={onCancel}
          style={{
            border: 'none',
            background: 'none',
            color: 'var(--text-secondary)',
            fontFamily: font,
            fontSize: TYPE.secondary,
            cursor: 'pointer',
            minHeight: 44,
            padding: '0 8px',
          }}
        >
          Cancel
        </button>
      ) : null}
    </div>
  )
}

function FollowRow({
  person,
  following,
  onUnfollowRequest,
  onFollowed,
}: {
  person: FollowListPerson
  following: boolean
  onUnfollowRequest: () => void
  onFollowed: (id: string) => void
}) {
  const handle = person.username
  const name = person.displayName?.trim()
  return (
    <li>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, borderBottom: '1px solid var(--border)' }}>
        <PendingNavLink
          href={`/profile/${person.username}`}
          indicator="overlay"
          ringSize={22}
          style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, textDecoration: 'none', color: 'inherit' }}
        >
          <span style={{
            width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
            background: person.avatarUrl ? 'none' : 'linear-gradient(135deg, var(--gold), var(--gold-2))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {person.avatarUrl ? (
              <img src={person.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <span style={{ fontFamily: font, fontSize: TYPE.label, fontWeight: 700, color: 'var(--bg)' }}>
                {handle.slice(0, 2).toUpperCase()}
              </span>
            )}
          </span>
          <span style={{ minWidth: 0, flex: 1 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: font, fontSize: TYPE.secondary, fontWeight: 600 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>@{handle}</span>
              <ArtistBadge isArtist={person.isArtist} artistStatus={null} size={11} />
            </span>
            {name && name.toLowerCase() !== handle.toLowerCase() ? (
              <span style={{ display: 'block', fontFamily: font, fontSize: TYPE.meta, color: 'var(--text-muted)', marginTop: 1 }}>
                {name}
              </span>
            ) : null}
          </span>
        </PendingNavLink>
        <MargoFollowButton
          profileId={person.id}
          following={following}
          label={following ? 'Following' : 'Follow'}
          onToggle={() => {
            if (following) {
              onUnfollowRequest()
              return
            }
            void (async () => {
              const { data: authData } = await supabase.auth.getUser()
              const uid = authData.user?.id
              if (!uid) return
              const { error } = await supabase.from('follows').insert({ follower_id: uid, followee_id: person.id })
              if (!error) onFollowed(person.id)
            })()
          }}
          className="margo-btn margo-btn--follow margo-profile-follow-row-btn"
        />
      </div>
    </li>
  )
}