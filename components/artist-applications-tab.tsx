'use client'
import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { AdminApplicationConfirmModal } from '@/components/admin-application-confirm-modal'
import {
  AdminActionButton,
  AdminCard,
  AdminEmptyState,
  AdminFilterChip,
  AdminPageHeader,
  AdminStatusPill,
} from '@/components/admin/admin-ui-kit'
import { AdminListPageSkeleton } from '@/components/admin/admin-skeletons'

// ── Types ──
interface ArtistApplicationRow {
  id: string
  profile_id: string
  status: 'pending' | 'approved' | 'rejected'
  display_artist_name: string
  links: Record<string, string>
  link_items: { url: string; label: string }[]
  valid_link_count: number
  note: string | null
  rights_agreed: boolean
  submitted_at: string
  reviewed_at: string | null
  applicant_type: string | null
  verification_method: string | null
  verification_code: string | null
  verified_at: string | null
  username?: string | null
  avatar_url?: string | null
  profile_display_name?: string | null
  profile_created_at?: string | null
  follower_count: number
}

interface ArtistProfileRow {
  id: string
  username: string
  display_name: string
  avatar_url: string | null
  artist_status: 'active' | 'warned' | 'frozen' | 'removed'
  artist_status_reason: string | null
  artist_status_updated_at: string | null
}

async function adminFetch(input: string, init?: RequestInit) {
  const headers = new Headers(init?.headers)
  if (!headers.has('Content-Type') && init?.body) headers.set('Content-Type', 'application/json')
  return fetch(input, { ...init, credentials: 'include', headers })
}

const S: Record<string, any> = {
  input: {
    width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px',
    color: 'var(--text)', fontFamily: 'var(--font-lora), serif',
    fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box',
  },
  label: {
    display: 'block', fontFamily: 'var(--font-lora), serif',
    fontSize: '0.55rem', color: 'rgba(255,255,255,0.4)',
    textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: '6px',
  },
  btn: {
    padding: '10px 20px', background: 'var(--gold)', color: 'var(--bg)',
    border: 'none', borderRadius: '10px', fontFamily: 'var(--font-lora), serif',
    fontWeight: 700, fontSize: '0.75rem', letterSpacing: '1px',
    textTransform: 'uppercase', cursor: 'pointer',
  },
  ghostBtn: {
    padding: '8px 16px', background: 'transparent', color: 'rgba(255,255,255,0.4)',
    border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px',
    fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem',
    letterSpacing: '1px', textTransform: 'uppercase', cursor: 'pointer',
  },
  dangerBtn: {
    padding: '8px 16px', background: 'transparent', color: '#ff6060',
    border: '1px solid rgba(255,96,96,0.3)', borderRadius: '8px',
    fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem',
    letterSpacing: '1px', textTransform: 'uppercase', cursor: 'pointer',
  },
  card: {
    background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '14px', padding: '16px', marginBottom: '10px',
  },
}

const STATUS_COLOR: Record<string, string> = {
  active: 'rgba(255,255,255,0.35)',
  warned: '#ffc847',
  frozen: '#7B9FFF',
  removed: '#ff6060',
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden
      style={{
        flexShrink: 0,
        marginTop: 4,
        transform: open ? 'rotate(90deg)' : 'none',
        transition: 'transform 150ms ease',
      }}
    >
      <path d="M4 2L8 6L4 10" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// ── Applications section ──
function ApplicationsSection({
  initialFilter = 'pending',
  onActionDone,
  onStatsChange,
}: {
  initialFilter?: 'pending' | 'approved' | 'rejected' | 'all'
  onActionDone?: () => void
  onStatsChange?: (stats: { pending: number; approved: number }) => void
}) {
  const [applications, setApplications] = useState<ArtistApplicationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>(initialFilter)
  const [actioningId, setActioningId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{
    app: ArtistApplicationRow
    decision: 'approved' | 'rejected'
  } | null>(null)
  const [confirmPhase, setConfirmPhase] = useState<'confirm' | 'loading' | 'success' | 'error'>('confirm')
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [rejectNote, setRejectNote] = useState('')

  const priorFor = (app: ArtistApplicationRow) =>
    applications.filter((a) => a.profile_id === app.profile_id && a.id !== app.id)

  useEffect(() => {
    setFilter(initialFilter)
  }, [initialFilter])

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await adminFetch('/api/admin/artist-applications')
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || ('HTTP ' + res.status))
      const list = Array.isArray(body.applications) ? body.applications : []
      setApplications(list)
      onStatsChange?.({
        pending: list.filter((a: ArtistApplicationRow) => a.status === 'pending').length,
        approved: list.filter((a: ArtistApplicationRow) => a.status === 'approved').length,
      })
    } catch (e: any) {
      console.error('Failed to load artist applications:', e)
      setError(e?.message || 'Failed to load applications')
      setApplications([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const runReview = async () => {
    if (!confirm) return
    const app = confirm.app
    const decision = confirm.decision
    setConfirmPhase('loading')
    setConfirmError(null)
    setActioningId(app.id)
    try {
      const res = await adminFetch('/api/admin/artist-applications', {
        method: 'PATCH',
        body: JSON.stringify({
          id: app.id,
          status: decision,
          rejectionNote: decision === 'rejected' ? rejectNote.trim() || undefined : undefined,
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || 'Could not save decision')
      setConfirmPhase('success')
      toast.success(decision === 'approved' ? 'Artist approved' : 'Application rejected')
      onActionDone?.()
      window.setTimeout(async () => {
        setConfirm(null)
        setConfirmPhase('confirm')
        setRejectNote('')
        await load()
        setActioningId(null)
      }, 900)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not save decision'
      setConfirmPhase('error')
      setConfirmError(msg)
      setActioningId(null)
    }
  }

  const filtered = applications.filter(a => filter === 'all' ? true : a.status === filter)

  const toggleExpand = (id: string) => {
    setExpandedId(prev => (prev === id ? null : id))
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
          <AdminFilterChip
            key={f}
            active={filter === f}
            onClick={() => {
              setFilter(f)
              setExpandedId(null)
            }}
          >
            {f}
          </AdminFilterChip>
        ))}
      </div>

      {error && (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: '#ff6060', fontSize: '0.75rem', marginBottom: '12px' }}>{error}</p>
      )}

      {loading ? (
        <AdminListPageSkeleton cards={2} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState>No {filter !== 'all' ? filter : ''} applications.</AdminEmptyState>
      ) : filtered.map(app => {
        const isExpanded = expandedId === app.id
        const noteSnippet = app.note && app.note.length > 80 ? app.note.slice(0, 80) + '…' : app.note
        const sunoOk = app.verification_method === 'suno'
        const linkBadgeColor =
          sunoOk || app.valid_link_count >= 3 ? 'var(--gold)' : '#ff6060'
        const prior = priorFor(app)
        const pendingCard = app.status === 'pending'
        return (
          <AdminCard key={app.id} onClick={() => toggleExpand(app.id)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
              <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '1rem', color: 'var(--text)', margin: 0 }}>
                {app.display_artist_name}
              </p>
              <AdminStatusPill tone={app.status === 'pending' ? 'pending' : app.status === 'approved' ? 'active' : 'danger'}>
                {app.status}
              </AdminStatusPill>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              {app.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={app.avatar_url}
                  alt=""
                  width={48}
                  height={48}
                  style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                />
              ) : (
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: '50%',
                    background: 'rgba(255,255,255,0.08)',
                    flexShrink: 0,
                  }}
                />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', marginBottom: 6 }}>
                  @{app.username || 'unknown'} ·{' '}
                  {new Date(app.submitted_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </p>
                <p
                  style={{
                    fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
                    fontSize: '0.65rem',
                    color: 'rgba(255,255,255,0.35)',
                    marginBottom: 8,
                    textTransform: 'uppercase',
                    letterSpacing: '1px',
                  }}
                >
                  {app.follower_count} followers · {app.valid_link_count} links · {app.rights_agreed ? 'Yes' : 'No'} rights
                </p>
                {!isExpanded && noteSnippet ? (
                  <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', marginTop: 8 }}>
                    &ldquo;{noteSnippet}&rdquo;
                  </p>
                ) : null}
              </div>
              <Chevron open={isExpanded} />
            </div>

            {pendingCard ? (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}
              >
                <AdminActionButton
                  variant="primary"
                  fullWidth
                  disabled={actioningId === app.id}
                  onClick={() => {
                    setConfirmPhase('confirm')
                    setRejectNote('')
                    setConfirm({ app, decision: 'approved' })
                  }}
                >
                  Approve
                </AdminActionButton>
                <AdminActionButton
                  variant="danger"
                  fullWidth
                  disabled={actioningId === app.id}
                  onClick={() => {
                    setConfirmPhase('confirm')
                    setRejectNote('')
                    setConfirm({ app, decision: 'rejected' })
                  }}
                >
                  Reject
                </AdminActionButton>
              </div>
            ) : null}

            {isExpanded && (
              <div onClick={(e) => e.stopPropagation()} style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                {app.username ? (
                  <a
                    href={`/profile/${app.username}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'var(--gold)', textDecoration: 'none' }}
                  >
                    Open Margo profile
                  </a>
                ) : null}
                <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'rgba(255,255,255,0.45)', margin: '10px 0' }}>
                  Account created {app.profile_created_at ? new Date(app.profile_created_at).toLocaleDateString() : '—'}
                  {' · '}{app.follower_count} followers
                  {' · '}{app.applicant_type || 'independent'}
                </p>
                <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'rgba(255,255,255,0.45)', marginBottom: '10px' }}>
                  Verification: {app.verification_method || 'manual'}
                  {app.verification_code ? ` · code ${app.verification_code}` : ''}
                  {app.verified_at ? ` · verified ${new Date(app.verified_at).toLocaleString()}` : ''}
                </p>
                <span style={{
                  display: 'inline-block', padding: '4px 10px', borderRadius: '999px', marginBottom: '12px',
                  fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', letterSpacing: '0.5px',
                  border: `1px solid ${linkBadgeColor}`, color: linkBadgeColor,
                }}>
                  {sunoOk ? 'Suno verified' : `${app.valid_link_count} valid https links`}
                </span>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  {(app.link_items?.length ? app.link_items : []).map((item) => (
                    <a key={item.url} href={item.url} target="_blank" rel="noreferrer"
                      style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'var(--gold)', textDecoration: 'none' }}>
                      {item.label}
                    </a>
                  ))}
                  {!app.link_items?.length && (
                    <span style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'rgba(255,255,255,0.25)', fontStyle: 'normal' }}>
                      No https links
                    </span>
                  )}
                </div>
                <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'rgba(255,255,255,0.35)', marginBottom: '8px' }}>
                  Rights warranty: {app.rights_agreed ? 'yes' : 'no'}
                </p>
                {app.note && (
                  <p style={{
                    fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)',
                    fontStyle: 'normal', marginBottom: '12px',
                  }}>
                    &ldquo;{app.note}&rdquo;
                  </p>
                )}
                {prior.length > 0 && (
                  <div style={{ marginBottom: '12px' }}>
                    <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '6px' }}>
                      Earlier applications
                    </p>
                    {prior.map((p) => (
                      <p key={p.id} style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'rgba(255,255,255,0.45)', margin: '2px 0' }}>
                        {p.status} · {new Date(p.submitted_at).toLocaleDateString()}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </AdminCard>
        )
      })}

      <AdminApplicationConfirmModal
        open={!!confirm}
        title={
          confirm
            ? confirm.decision === 'approved'
              ? `Approve ${confirm.app.display_artist_name}?`
              : `Reject ${confirm.app.display_artist_name}?`
            : ''
        }
        body={
          confirm?.decision === 'approved'
            ? 'They become an artist and get a notification in Margo.'
            : 'They stay a listener and get a notification in Margo.'
        }
        confirmLabel="Confirm"
        confirmTone={confirm?.decision === 'rejected' ? 'danger' : 'gold'}
        rejectReason={confirm?.decision === 'rejected' ? rejectNote : undefined}
        onRejectReason={confirm?.decision === 'rejected' ? setRejectNote : undefined}
        phase={confirmPhase}
        errorMessage={confirmError}
        onConfirm={() => void runReview()}
        onCancel={() => {
          if (confirmPhase === 'loading') return
          setConfirm(null)
          setConfirmPhase('confirm')
          setRejectNote('')
        }}
      />
    </div>
  )
}

// ── Moderation section (approved artists — warn/freeze/remove) ──
function ModerationSection({ onActionDone }: { onActionDone?: () => void }) {
  const [artists, setArtists] = useState<ArtistProfileRow[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'active' | 'warned' | 'frozen' | 'removed' | 'all'>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [actionTarget, setActionTarget] = useState<{ id: string; type: 'warn' | 'freeze' | 'remove' } | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await adminFetch('/api/admin/artist-moderation')
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || ('HTTP ' + res.status))
      setArtists(Array.isArray(body.artists) ? body.artists : [])
    } catch (e: any) {
      console.error('Failed to load artists:', e)
      setError(e?.message || 'Failed to load artists')
      setArtists([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const applyAction = async () => {
    if (!actionTarget) return
    const statusMap = { warn: 'warned', freeze: 'frozen', remove: 'removed' } as const
    const newStatus = statusMap[actionTarget.type]

    setError(null)
    try {
      const res = await adminFetch('/api/admin/artist-moderation', {
        method: 'PATCH',
        body: JSON.stringify({
          id: actionTarget.id,
          status: newStatus,
          reason,
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || ('HTTP ' + res.status))
      setActionTarget(null)
      setReason('')
      await load()
      onActionDone?.()
    } catch (e: any) {
      console.error('Failed to apply moderation action:', e)
      setError(e?.message || 'Failed to apply moderation action')
    }
  }

  const quickRestore = async (id: string) => {
    setError(null)
    try {
      const res = await adminFetch('/api/admin/artist-moderation', {
        method: 'PATCH',
        body: JSON.stringify({ id, status: 'active', reason: null }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || ('HTTP ' + res.status))
      await load()
      onActionDone?.()
    } catch (e: any) {
      console.error('Failed to restore artist:', e)
      setError(e?.message || 'Failed to restore artist')
    }
  }

  const filtered = artists.filter(a => filter === 'all' ? true : a.artist_status === filter)

  const toggleExpand = (id: string) => {
    setExpandedId(prev => {
      if (prev === id) {
        if (actionTarget?.id === id) {
          setActionTarget(null)
          setReason('')
        }
        return null
      }
      return id
    })
  }

  const startAction = (id: string, type: 'warn' | 'freeze' | 'remove') => {
    setExpandedId(id)
    setActionTarget({ id, type })
    setReason('')
  }

  if (loading) {
    return <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.3)', textAlign: 'center', padding: '32px' }}>Loading…</p>
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {(['active', 'warned', 'frozen', 'removed', 'all'] as const).map(f => (
          <button key={f} type="button" onClick={() => { setFilter(f); setExpandedId(null); setActionTarget(null); setReason('') }} style={{
            ...S.ghostBtn,
            borderBottom: filter === f ? '1px solid var(--gold)' : '1px solid transparent',
            color: filter === f ? 'var(--gold)' : 'rgba(255,255,255,0.35)',
            borderRadius: 0, padding: '4px 12px',
          }}>{f}</button>
        ))}
      </div>

      {error && (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: '#ff6060', fontSize: '0.75rem', marginBottom: '12px' }}>{error}</p>
      )}

      {filtered.length === 0 ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.85rem', color: 'rgba(255,255,255,0.25)', fontStyle: 'normal', textAlign: 'center', padding: '32px' }}>
          No {filter !== 'all' ? filter : ''} artists.
        </p>
      ) : filtered.map(artist => {
        const isExpanded = expandedId === artist.id
        const reasonGlance = artist.artist_status_reason
          ? (artist.artist_status_reason.length > 60
            ? artist.artist_status_reason.slice(0, 60) + '…'
            : artist.artist_status_reason)
          : null

        return (
          <div
            key={artist.id}
            style={{ ...S.card, cursor: 'pointer' }}
            onClick={() => toggleExpand(artist.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                toggleExpand(artist.id)
              }
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '1rem', color: 'var(--text)', marginBottom: '4px' }}>
                  {artist.display_name}{' '}
                  <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem' }}>@{artist.username}</span>
                </p>
                <p style={{
                  fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem',
                  color: STATUS_COLOR[artist.artist_status], textTransform: 'uppercase', letterSpacing: '1px',
                }}>
                  {artist.artist_status}
                  {!isExpanded && reasonGlance ? ` — ${reasonGlance}` : ''}
                </p>
              </div>
              <Chevron open={isExpanded} />
            </div>

            {isExpanded && (
              <div onClick={(e) => e.stopPropagation()} style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                {artist.artist_status_reason && (
                  <p style={{
                    fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'rgba(255,255,255,0.45)',
                    marginBottom: '8px', lineHeight: 1.5,
                  }}>
                    Current reason: {artist.artist_status_reason}
                  </p>
                )}
                {artist.artist_status_updated_at && (
                  <p style={{
                    fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.28)',
                    marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '1px',
                  }}>
                    Updated {new Date(artist.artist_status_updated_at).toLocaleString()}
                  </p>
                )}

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: actionTarget?.id === artist.id ? '14px' : 0 }}>
                  {artist.artist_status !== 'removed' && (
                    <button
                      type="button"
                      onClick={() => startAction(artist.id, 'warn')}
                      style={S.ghostBtn}
                    >Warn</button>
                  )}
                  {artist.artist_status === 'frozen'
                    ? <button type="button" onClick={() => quickRestore(artist.id)} style={S.btn}>Unfreeze</button>
                    : artist.artist_status !== 'removed' && (
                      <button type="button" onClick={() => startAction(artist.id, 'freeze')} style={S.dangerBtn}>Freeze</button>
                    )}
                  {artist.artist_status === 'removed'
                    ? <button type="button" onClick={() => quickRestore(artist.id)} style={S.btn}>Restore</button>
                    : (
                      <button type="button" onClick={() => startAction(artist.id, 'remove')} style={S.dangerBtn}>Remove</button>
                    )}
                </div>

                {actionTarget?.id === artist.id && (
                  <div style={{ paddingTop: '4px' }}>
                    <label style={S.label}>Reason (shown to the artist)</label>
                    <textarea
                      value={reason}
                      onChange={e => setReason(e.target.value)}
                      rows={2}
                      style={{ ...S.input, resize: 'vertical', marginBottom: '10px' }}
                      placeholder="Explain why. This becomes their notification and, if frozen, the message on their status page."
                    />
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" onClick={applyAction} disabled={!reason.trim()} style={{ ...S.btn, opacity: reason.trim() ? 1 : 0.5 }}>
                        Confirm {actionTarget.type}
                      </button>
                      <button type="button" onClick={() => { setActionTarget(null); setReason('') }} style={S.ghostBtn}>Cancel</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Main tab — replaces the old Firebase-backed ArtistsTab ──
export function ArtistApplicationsTab({
  initialApplicationsFilter = 'pending',
  initialSection = 'applications',
  onActionDone,
}: {
  initialApplicationsFilter?: 'pending' | 'approved' | 'rejected' | 'all'
  initialSection?: 'applications' | 'moderation'
  onActionDone?: () => void
}) {
  const [section, setSection] = useState<'applications' | 'moderation'>(initialSection)
  const [appStats, setAppStats] = useState({ pending: 0, approved: 0 })

  useEffect(() => {
    setSection(initialSection)
  }, [initialSection])

  const headerDescription =
    section === 'applications'
      ? `${appStats.pending} application${appStats.pending === 1 ? '' : 's'}, ${appStats.approved} approved.`
      : 'Artist status and moderation.'

  return (
    <div>
      <AdminPageHeader title="Artists" description={headerDescription} />
      <div style={{ display: 'flex', gap: '4px', marginBottom: '24px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        {(['applications', 'moderation'] as const).map(s => (
          <button key={s} type="button" onClick={() => setSection(s)} style={{
            padding: '8px 20px', background: 'none', border: 'none', cursor: 'pointer',
            fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', fontWeight: 700,
            letterSpacing: '2px', textTransform: 'uppercase',
            color: section === s ? 'var(--gold)' : 'rgba(255,255,255,0.35)',
            borderBottom: section === s ? '2px solid var(--gold)' : '2px solid transparent',
          }}>
            {s === 'applications' ? 'Applications' : 'Moderation'}
          </button>
        ))}
      </div>

      {section === 'applications' ? (
        <ApplicationsSection
          initialFilter={initialApplicationsFilter}
          onActionDone={onActionDone}
          onStatsChange={setAppStats}
        />
      ) : (
        <ModerationSection onActionDone={onActionDone} />
      )}
    </div>
  )
}
