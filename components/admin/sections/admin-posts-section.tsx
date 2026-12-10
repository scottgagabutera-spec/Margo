'use client'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminApplicationConfirmModal } from '@/components/admin-application-confirm-modal'
import { useAdminCounts } from '@/components/admin/admin-counts-context'
import { AdminListPageSkeleton } from '@/components/admin/admin-skeletons'
import { AdminFilterChip, AdminPageHeader, adminCountGt } from '@/components/admin/admin-ui-kit'
import { adminFetch, adminStyles as S } from '@/components/admin/admin-shared'

// ── Types ──
interface Echo {
  id: string; lyric?: string; song?: string; artist?: string
  username?: string; emotion?: string; timestamp?: number; status?: string
}
interface CatalogPost {
  id: string; text: string; emotion: string | null; status: string
  song: string | null; artist: string | null; username: string | null
  displayName?: string | null
  flagCount?: number
}

type PostFilter = 'all' | 'active' | 'private' | 'hidden' | 'flagged' | string

function normalizePostFilter(raw: string | null | undefined): PostFilter {
  if (!raw) return 'active'
  return raw
}

export function AdminPostsSection({ initialFilter = 'active' }: { initialFilter?: string }) {
  const { counts, invalidateCounts } = useAdminCounts()
  const [search, setSearch] = useState('')
  const [expandedPost, setExpandedPost] = useState<string | null>(null)
  const [echoes, setEchoes] = useState<Record<string, Echo[]>>({})
  const [catalogPosts, setCatalogPosts] = useState<CatalogPost[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [catalogFilter, setCatalogFilter] = useState<PostFilter>(normalizePostFilter(initialFilter))

  useEffect(() => {
    setCatalogFilter(normalizePostFilter(initialFilter))
  }, [initialFilter])

  const extraStatusChips = useMemo(() => {
    if (!counts) return []
    const reserved = new Set(['active', 'hidden', 'private'])
    return Object.keys(counts.posts_top_level_by_status)
      .filter((k) => !reserved.has(k))
      .sort()
  }, [counts])
  type VisibilityTarget =
    | { kind: 'post'; post: CatalogPost }
    | { kind: 'echo'; parentId: string; echo: Echo }

  const [hideConfirm, setHideConfirm] = useState<VisibilityTarget | null>(null)
  const [hideConfirmPhase, setHideConfirmPhase] = useState<'confirm' | 'loading' | 'success' | 'error'>('confirm')
  const [hideConfirmError, setHideConfirmError] = useState<string | null>(null)
  const [catalogBusyId, setCatalogBusyId] = useState<string | null>(null)
  const [catalogActionError, setCatalogActionError] = useState<string | null>(null)
  const [echoesLoadingId, setEchoesLoadingId] = useState<string | null>(null)
  const [echoBusyId, setEchoBusyId] = useState<string | null>(null)

  const loadEchoes = async (postId: string) => {
    setEchoesLoadingId(postId)
    setCatalogActionError(null)
    try {
      const res = await adminFetch('/api/admin/catalog-posts?parent_post_id=' + encodeURIComponent(postId))
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || ('HTTP ' + res.status))
      const list: Echo[] = Array.isArray(body.echoes) ? body.echoes : []
      setEchoes(prev => ({ ...prev, [postId]: list }))
    } catch (e: any) {
      setCatalogActionError(e.message || 'Failed to load lyric backs')
      setEchoes(prev => ({ ...prev, [postId]: [] }))
    } finally {
      setEchoesLoadingId(null)
    }
  }

  const toggleExpandPost = (postId: string) => {
    if (expandedPost === postId) {
      setExpandedPost(null)
      return
    }
    setExpandedPost(postId)
    if (!echoes[postId]) loadEchoes(postId)
  }

  useEffect(() => {
    let cancelled = false
    async function loadCatalog() {
      setCatalogLoading(true)
      setCatalogError(null)
      try {
        const res = await adminFetch('/api/admin/catalog-posts')
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.error || `HTTP ${res.status}`)
        }
        const data = await res.json()
        if (!cancelled) setCatalogPosts(data.posts || [])
      } catch (e: any) {
        if (!cancelled) {
          setCatalogError(e.message || 'Failed to load catalog')
          setCatalogPosts([])
        }
      } finally {
        if (!cancelled) setCatalogLoading(false)
      }
    }
    loadCatalog()
    return () => { cancelled = true }
  }, [])

  const patchSupabasePostStatus = async (postId: string, status: string) => {
    const res = await adminFetch('/api/admin/catalog-posts', {
      method: 'PATCH',
      body: JSON.stringify({ id: postId, status }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`)
    return body as { id: string; status: string }
  }

  const visibilityIsHidden = (target: VisibilityTarget): boolean => {
    const status = target.kind === 'post' ? target.post.status : target.echo.status
    return status === 'hidden'
  }

  const runVisibilityChange = async (target: VisibilityTarget) => {
    const currentStatus = target.kind === 'post' ? target.post.status : target.echo.status
    const newStatus = currentStatus === 'hidden' ? 'active' : 'hidden'
    setHideConfirmPhase('loading')
    setHideConfirmError(null)
    setCatalogActionError(null)
    if (target.kind === 'post') {
      if (catalogBusyId) return
      setCatalogBusyId(target.post.id)
    } else if (echoBusyId) {
      return
    } else {
      setEchoBusyId(target.echo.id)
    }
    try {
      await patchSupabasePostStatus(
        target.kind === 'post' ? target.post.id : target.echo.id,
        newStatus,
      )
      if (target.kind === 'post') {
        setCatalogPosts((prev) =>
          prev.map((p) => (p.id === target.post.id ? { ...p, status: newStatus } : p)),
        )
        invalidateCounts()
      } else {
        setEchoes((prev) => ({
          ...prev,
          [target.parentId]: (prev[target.parentId] || []).map((e) =>
            e.id === target.echo.id ? { ...e, status: newStatus } : e,
          ),
        }))
      }
      setHideConfirmPhase('success')
      const label = target.kind === 'post' ? 'Post' : 'Lyric back'
      toast.success(newStatus === 'hidden' ? `${label} hidden` : `${label} visible again`)
      window.setTimeout(() => {
        setHideConfirm(null)
        setHideConfirmPhase('confirm')
      }, 700)
    } catch (e: any) {
      setHideConfirmPhase('error')
      const msg = e.message || (target.kind === 'post' ? 'Failed to update post status' : 'Failed to update lyric back')
      setHideConfirmError(msg)
      toast.error(msg)
    } finally {
      setCatalogBusyId(null)
      setEchoBusyId(null)
    }
  }

  const filteredCatalog = catalogPosts.filter(p => {
    if (catalogFilter === 'active' && p.status !== 'active') return false
    if (catalogFilter === 'private' && p.status !== 'private') return false
    if (catalogFilter === 'hidden' && p.status !== 'hidden') return false
    if (catalogFilter === 'flagged' && !(p.flagCount && p.flagCount > 0)) return false
    if (
      catalogFilter !== 'all'
      && catalogFilter !== 'active'
      && catalogFilter !== 'private'
      && catalogFilter !== 'hidden'
      && catalogFilter !== 'flagged'
      && p.status !== catalogFilter
    ) {
      return false
    }
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (p.text || '').toLowerCase().includes(q) ||
      (p.song || '').toLowerCase().includes(q) ||
      (p.artist || '').toLowerCase().includes(q) ||
      (p.username || '').toLowerCase().includes(q) ||
      (p.displayName || '').toLowerCase().includes(q)
  })

  const chip = (active: boolean) => ({
    ...S.ghostBtn,
    fontFamily: 'var(--font-lora), serif',
    fontSize: '0.6rem',
    textTransform: 'uppercase' as const,
    letterSpacing: '1.5px',
    borderBottom: active ? '1px solid var(--gold)' : '1px solid transparent',
    color: active ? 'var(--gold)' : 'rgba(255,255,255,0.35)',
    borderRadius: 0,
    padding: '4px 12px',
  })

  const statusChip = (status: string) => {
    const isPrivate = status === 'private'
    const isHidden = status === 'hidden'
    return (
      <span style={{
        fontFamily: 'var(--font-lora), serif', fontSize: '0.5rem', fontWeight: 700,
        textTransform: 'uppercase', letterSpacing: '1.5px',
        color: isPrivate ? 'var(--gold)' : isHidden ? '#ff6060' : 'rgba(255,255,255,0.4)',
        border: `1px solid ${isPrivate ? 'var(--gold)' : isHidden ? 'rgba(255,96,96,0.4)' : 'rgba(255,255,255,0.15)'}`,
        borderRadius: '6px', padding: '2px 8px',
      }}>{status}</span>
    )
  }

  const renderEchoPanel = (parentId: string) => {
    const postEchoes = echoes[parentId] || []
    const loading = echoesLoadingId === parentId
    const activeN = postEchoes.filter(e => e.status !== 'hidden' && e.status !== 'private').length
    const hiddenN = postEchoes.filter(e => e.status === 'hidden').length
    const privateN = postEchoes.filter(e => e.status === 'private').length
    return (
      <div style={{ marginTop: '16px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '14px' }}>
        <p style={{
          fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.3)',
          textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: '12px',
        }}>
          Lyric backs
          {!loading && postEchoes.length > 0 ? ` — ${activeN} active · ${hiddenN} hidden · ${privateN} private` : ''}
        </p>
        {loading ? (
          <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.7rem', color: 'rgba(255,255,255,0.25)', fontStyle: 'italic', textAlign: 'center', padding: '12px 0' }}>Loading lyric backs…</p>
        ) : postEchoes.length === 0 ? (
          <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.7rem', color: 'rgba(255,255,255,0.25)', fontStyle: 'italic', textAlign: 'center', padding: '12px 0' }}>No lyric backs yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {postEchoes.map(echo => {
              const isEchoHidden = echo.status === 'hidden'
              const isEchoPrivate = echo.status === 'private'
              return (
                <div key={echo.id} style={{
                  background: isEchoHidden ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.04)',
                  borderRadius: '12px', padding: '12px 14px',
                  border: '1px solid ' + (isEchoHidden ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)'),
                  opacity: isEchoHidden ? 0.5 : 1,
                  display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px',
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontFamily: 'var(--font-lora), serif', fontStyle: 'italic', fontSize: '0.85rem', color: 'var(--text)', lineHeight: 1.5, marginBottom: '6px' }}>
                      &ldquo;{echo.lyric}&rdquo;
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '1px' }}>
                        {[echo.song, echo.artist, echo.username || 'anon'].filter(Boolean).join(' · ')}
                      </span>
                      {echo.emotion && (
                        <span style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '1px' }}>{echo.emotion}</span>
                      )}
                      {isEchoHidden && <span style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.5rem', color: '#ff6060', textTransform: 'uppercase', letterSpacing: '1px' }}>hidden</span>}
                      {isEchoPrivate && <span style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.5rem', color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '1px' }}>private</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setHideConfirm({ kind: 'echo', parentId, echo })
                      setHideConfirmPhase('confirm')
                      setHideConfirmError(null)
                    }}
                    disabled={echoBusyId === echo.id}
                    className="admin-pressable"
                    style={{ ...(isEchoHidden ? S.btn : S.dangerBtn), flexShrink: 0, opacity: echoBusyId === echo.id ? 0.6 : 1, minHeight: 44 }}
                  >
                    {echoBusyId === echo.id ? '…' : isEchoHidden ? 'Show' : 'Hide'}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const activePostCount = useMemo(
    () => catalogPosts.filter((p) => (p.status || 'active') === 'active').length,
    [catalogPosts],
  )
  const hiddenPostCount = useMemo(
    () => catalogPosts.filter((p) => p.status === 'hidden').length,
    [catalogPosts],
  )

  return (
    <div>
      <AdminPageHeader
        title="Posts"
        description={`${catalogLoading ? '…' : activePostCount} active, ${catalogLoading ? '…' : hiddenPostCount} hidden. Feed and Discover posts.`}
      />
      <input
        type="text"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search posts, songs, artists, users…"
        style={{ ...S.input, marginBottom: '12px' }}
      />

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {(['active', 'hidden', 'flagged', 'private'] as const).map((f) => (
          <AdminFilterChip key={f} active={catalogFilter === f} onClick={() => setCatalogFilter(f)}>
            {f}
            {f === 'flagged' && counts && adminCountGt(counts.posts_flagged_top_level, 0)
              ? ` ${counts.posts_flagged_top_level}`
              : ''}
          </AdminFilterChip>
        ))}
        {extraStatusChips.map((f) => (
          <AdminFilterChip key={f} active={catalogFilter === f} onClick={() => setCatalogFilter(f)}>
            {f}
          </AdminFilterChip>
        ))}
        <AdminFilterChip active={catalogFilter === 'all'} onClick={() => setCatalogFilter('all')}>
          all
        </AdminFilterChip>
      </div>

      {catalogLoading ? (
        <AdminListPageSkeleton cards={4} />
      ) : catalogError ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: '#ff6060', fontSize: '0.75rem', padding: '12px 0' }}>{catalogError}</p>
      ) : filteredCatalog.length === 0 ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem', padding: '12px 0' }}>No posts match this filter.</p>
      ) : (
        filteredCatalog.map(post => {
          const status = post.status || 'active'
          const isHidden = status === 'hidden'
          const author = post.displayName || post.username || 'anon'
          const isExpanded = expandedPost === post.id
          const textRaw = (post.text || '').trim()
          const noText = textRaw.length === 0
          const snippet = noText
            ? 'No text'
            : textRaw.length > 120
              ? textRaw.slice(0, 120) + '…'
              : textRaw

          return (
            <div
              key={post.id}
              style={{
                ...S.card,
                opacity: isHidden ? 0.45 : 1,
                marginBottom: '10px',
                cursor: 'pointer',
              }}
              onClick={() => toggleExpandPost(post.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  toggleExpandPost(post.id)
                }
              }}
            >
              {/* Glance */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{
                    fontFamily: 'var(--font-lora), serif', fontStyle: 'italic', fontSize: '0.9rem',
                    color: 'var(--text)', marginBottom: '8px', lineHeight: 1.4,
                  }}>
                    &ldquo;{isExpanded ? (noText ? 'No text' : post.text) : snippet}&rdquo;
                  </p>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    {statusChip(status)}
                    <span style={{
                      fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem',
                      color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '1px',
                    }}>
                      {author}
                    </span>
                    {(post.flagCount || 0) > 0 && (
                      <span style={{
                        fontFamily: 'var(--font-lora), serif', fontSize: '0.5rem',
                        color: '#ff6060', textTransform: 'uppercase', letterSpacing: '1px',
                      }}>
                        {post.flagCount} flag{(post.flagCount || 0) === 1 ? '' : 's'}
                      </span>
                    )}
                    {!isExpanded && (post.song || post.artist) && (
                      <span style={{
                        fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem',
                        color: 'rgba(255,255,255,0.25)', textTransform: 'uppercase', letterSpacing: '1px',
                      }}>
                        {[post.song, post.artist].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </div>
                </div>
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  aria-hidden
                  style={{
                    flexShrink: 0,
                    marginTop: 4,
                    transform: isExpanded ? 'rotate(90deg)' : 'none',
                    transition: 'transform 150ms ease',
                  }}
                >
                  <path d="M4 2L8 6L4 10" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              {/* Expand */}
              {isExpanded && (
                <div onClick={(e) => e.stopPropagation()}>
                  <p style={{
                    fontFamily: 'var(--font-lora), serif', fontSize: '0.6rem',
                    color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '1px',
                    marginTop: '14px', marginBottom: '12px', lineHeight: 1.5,
                  }}>
                    {[post.song, post.artist, author, post.emotion].filter(Boolean).join(' · ')}
                  </p>
                  <button
                    type="button"
                    className="admin-pressable"
                    onClick={() => {
                      setHideConfirm({ kind: 'post', post })
                      setHideConfirmPhase('confirm')
                      setHideConfirmError(null)
                    }}
                    disabled={catalogBusyId === post.id}
                    style={{
                      ...(isHidden ? S.btn : S.dangerBtn),
                      opacity: catalogBusyId === post.id ? 0.6 : 1,
                      minHeight: 44,
                    }}
                  >
                    {catalogBusyId === post.id ? '…' : isHidden ? 'Show' : 'Hide'}
                  </button>
                  {renderEchoPanel(post.id)}
                </div>
              )}
            </div>
          )
        })
      )}
      {catalogActionError && (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: '#ff6060', fontSize: '0.75rem', padding: '8px 0 0' }}>{catalogActionError}</p>
      )}
      <AdminApplicationConfirmModal
        open={hideConfirm != null}
        title={
          hideConfirm && visibilityIsHidden(hideConfirm)
            ? hideConfirm.kind === 'post'
              ? 'Show this post on Feed and Discover?'
              : 'Show this lyric back on the thread?'
            : hideConfirm?.kind === 'echo'
              ? 'Hide this lyric back from the thread?'
              : 'Hide this post from Feed and Discover?'
        }
        body={
          hideConfirm && visibilityIsHidden(hideConfirm)
            ? hideConfirm.kind === 'post'
              ? 'Restores the post to active visibility. No message is sent to the author.'
              : 'Restores the lyric back to active visibility. No message is sent to the author.'
            : hideConfirm?.kind === 'echo'
              ? 'Sets lyric back status to hidden. The author is not notified.'
              : 'Sets post status to hidden. The author is not notified.'
        }
        confirmLabel={
          hideConfirmPhase === 'success'
            ? 'Done'
            : hideConfirm && visibilityIsHidden(hideConfirm)
              ? 'Show'
              : 'Hide'
        }
        confirmTone={hideConfirm && visibilityIsHidden(hideConfirm) ? 'gold' : 'danger'}
        phase={hideConfirmPhase}
        errorMessage={hideConfirmError}
        onConfirm={() => {
          if (hideConfirmPhase === 'success') {
            setHideConfirm(null)
            setHideConfirmPhase('confirm')
            return
          }
          if (hideConfirm) void runVisibilityChange(hideConfirm)
        }}
        onCancel={() => {
          if (hideConfirmPhase === 'loading') return
          setHideConfirm(null)
          setHideConfirmPhase('confirm')
          setHideConfirmError(null)
        }}
      />
    </div>
  )
}
