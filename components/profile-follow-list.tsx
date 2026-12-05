'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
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
  const [searchDraft, setSearchDraft] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set())
  const [unfollowTarget, setUnfollowTarget] = useState<FollowListPerson | null>(null)
  const itemsLenRef = useRef(0)
  const loadMoreRef = useRef<HTMLDivElement>(null)
  const { user } = useAuthGate()

  useEffect(() => {
    const t = window.setTimeout(() => setSearchQuery(searchDraft.trim()), SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(t)
  }, [searchDraft])

  const fetchAndMerge = useCallback(
    async (offset: number, append: boolean) => {
      if (offset === 0) setLoading(true)
      else setLoadingMore(true)
      const next = await fetchProfileFollowList(username, kind, {
        search: searchQuery || undefined,
        offset,
      })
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
    [username, kind, searchQuery],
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

  const title = kind === 'followers' ? 'Followers' : 'Following'
  const hostHandle = result && 'username' in result && result.username ? result.username : username

  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <div
        style={{
          maxWidth: '560px',
          margin: '0 auto',
          padding: 'calc(var(--nav-height, 72px) + 8px) 20px var(--margo-page-padding-bottom)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, minHeight: 44 }}>
          <BackButton fallbackHref={`/profile/${hostHandle}`} variant="chrome" label="Back to profile" />
          <p style={{ margin: 0, flex: 1, fontFamily: font, fontSize: 'var(--margo-type-h)', fontWeight: 500, color: 'var(--text-secondary)' }}>
            {title}
            <span style={{ fontWeight: 400, marginLeft: 6 }}>@{hostHandle}</span>
          </p>
        </div>

        <FollowSearchBar
          value={searchDraft}
          onChange={setSearchDraft}
          onCancel={() => {
            setSearchDraft('')
            setSearchQuery('')
          }}
        />

        {loading && <NotificationRowSkeletonList count={5} />}

        {!loading && result && !result.ok && result.error === 'not_found' && (
          <FollowEmpty>No one here by that name.</FollowEmpty>
        )}
        {!loading && result && !result.ok && result.error === 'private_profile' && (
          <FollowEmpty>This account is private.</FollowEmpty>
        )}
        {!loading && result && !result.ok && result.error === 'lists_private' && (
          <FollowEmpty>They keep this list private.</FollowEmpty>
        )}

        {!loading && result?.ok && result.items.length === 0 && (
          <FollowEmpty>{kind === 'followers' ? 'No one here yet.' : 'Not following anyone yet.'}</FollowEmpty>
        )}

        {!loading && result?.ok && result.items.length > 0 && (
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
          open={!!unfollowTarget}
          onOpenChange={(open) => { if (!open) setUnfollowTarget(null) }}
          title={`Unfollow @${unfollowTarget.username}?`}
          primaryLabel="Unfollow"
          onPrimary={async () => {
            if (!user?.id || !unfollowTarget) return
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
          }}
        />
      ) : null}
    </main>
  )
}

function FollowEmpty({ children }: { children: ReactNode }) {
  return (
    <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-secondary)' }}>{children}</p>
  )
}

function FollowSearchBar({
  value,
  onChange,
  onCancel,
}: {
  value: string
  onChange: (v: string) => void
  onCancel: () => void
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search"
        aria-label="Search this list"
        style={{
          flex: 1,
          height: 40,
          borderRadius: 10,
          border: '1px solid var(--border-hi)',
          background: 'var(--surface)',
          color: 'var(--text)',
          fontFamily: font,
          fontSize: TYPE.secondary,
          padding: '0 12px',
        }}
      />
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
  return (
    <li>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          minHeight: 56,
          borderBottom: '1px solid var(--border)',
        }}
      >
        <PendingNavLink
          href={`/profile/${person.username}`}
          indicator="overlay"
          ringSize={22}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flex: 1,
            minWidth: 0,
            textDecoration: 'none',
            color: 'inherit',
            borderRadius: 0,
          }}
        >
          <span
            style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              overflow: 'hidden',
              flexShrink: 0,
              background: person.avatarUrl
                ? 'none'
                : 'linear-gradient(135deg, var(--gold), var(--gold-2))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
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
              const { error } = await supabase.from('follows').insert({
                follower_id: uid,
                followee_id: person.id,
              })
              if (!error) onFollowed(person.id)
            })()
          }}
          className="margo-btn margo-btn--follow margo-profile-follow-row-btn"
        />
      </div>
    </li>
  )
}