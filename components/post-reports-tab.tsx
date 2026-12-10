'use client'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminApplicationConfirmModal } from '@/components/admin-application-confirm-modal'
import { useAdminCounts } from '@/components/admin/admin-counts-context'
import { AdminListPageSkeleton } from '@/components/admin/admin-skeletons'
import {
  AdminActionButton,
  AdminCard,
  AdminEmptyState,
  AdminFilterChip,
  AdminPageHeader,
  AdminStatusPill,
  reportsSubtitle,
} from '@/components/admin/admin-ui-kit'

type ReportStatus = 'pending' | 'reviewed' | 'dismissed' | 'all'

interface ReportRow {
  id: string
  kind?: 'post' | 'profile'
  postId: string
  reporterId: string
  reason: string
  reasonNote: string | null
  status: 'pending' | 'reviewed' | 'dismissed'
  createdAt: string
  postText: string
  postStatus: string | null
  song: string | null
  artist: string | null
  reporterUsername: string | null
  reporterDisplayName: string | null
}

const headingFont = 'var(--font-lora), serif'
const uiFont = 'var(--font-geist-sans), system-ui, sans-serif'

async function adminFetch(input: string, init?: RequestInit) {
  const headers = new Headers(init?.headers)
  if (!headers.has('Content-Type') && init?.body) headers.set('Content-Type', 'application/json')
  return fetch(input, { ...init, credentials: 'include', headers })
}

function isProfileReport(r: ReportRow): boolean {
  return r.kind === 'profile' || r.postStatus === 'profile'
}

function subjectUsername(r: ReportRow): string | null {
  if (!isProfileReport(r)) return null
  const m = (r.postText || '').match(/@([a-zA-Z0-9_]+)/)
  return m?.[1] ?? null
}

export function PostReportsTab({
  initialFilter = 'pending',
  onActionDone,
}: {
  initialFilter?: ReportStatus
  onActionDone?: () => void
}) {
  const { counts, invalidateCounts } = useAdminCounts()
  const [filter, setFilter] = useState<ReportStatus>(initialFilter)
  const [reports, setReports] = useState<ReportRow[]>([])
  const [loading, setLoading] = useState(true)
  const [actioningId, setActioningId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<{
    id: string
    status: 'reviewed' | 'dismissed' | 'pending'
    kind?: 'post' | 'profile'
  } | null>(null)
  const [hidePostTarget, setHidePostTarget] = useState<{ postId: string; snippet: string } | null>(null)
  const [confirmPhase, setConfirmPhase] = useState<'confirm' | 'loading' | 'success' | 'error'>('confirm')
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [hideConfirmPhase, setHideConfirmPhase] = useState<'confirm' | 'loading' | 'success' | 'error'>('confirm')
  const [hideConfirmError, setHideConfirmError] = useState<string | null>(null)

  const pendingListCount = useMemo(
    () => (filter === 'pending' ? reports.length : null),
    [filter, reports.length],
  )

  const headerDescription = useMemo(() => {
    if (filter === 'pending' && !loading && !error) {
      return reportsSubtitle(pendingListCount, counts?.pending_reports_partial ?? false)
    }
    if (counts?.pending_reports_partial) {
      return reportsSubtitle(counts.pending_reports_total, true)
    }
    if (filter === 'pending' && counts) {
      return reportsSubtitle(counts.pending_reports_total, false)
    }
    return 'Post and profile reports.'
  }, [filter, loading, error, pendingListCount, counts, reports.length])

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await adminFetch('/api/admin/post-reports?status=' + encodeURIComponent(filter))
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to load reports')
      setReports(json.reports || [])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load')
      setReports([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setFilter(initialFilter)
  }, [initialFilter])

  useEffect(() => {
    void load()
  }, [filter])

  const runStatusUpdate = async () => {
    if (!pendingAction) return
    const { id, status, kind } = pendingAction
    setConfirmPhase('loading')
    setConfirmError(null)
    setActioningId(id)
    try {
      const res = await adminFetch('/api/admin/post-reports', {
        method: 'PATCH',
        body: JSON.stringify({ id, status, kind }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Update failed')
      await load()
      onActionDone?.()
      invalidateCounts()
      setConfirmPhase('success')
      toast.success('Report updated')
      window.setTimeout(() => {
        setPendingAction(null)
        setConfirmPhase('confirm')
      }, 700)
    } catch (e: unknown) {
      setConfirmPhase('error')
      setConfirmError(e instanceof Error ? e.message : 'Update failed')
      toast.error(e instanceof Error ? e.message : 'Update failed')
    } finally {
      setActioningId(null)
    }
  }

  const runHidePost = async () => {
    if (!hidePostTarget) return
    setHideConfirmPhase('loading')
    setHideConfirmError(null)
    setActioningId(hidePostTarget.postId)
    try {
      const res = await adminFetch('/api/admin/catalog-posts', {
        method: 'PATCH',
        body: JSON.stringify({ id: hidePostTarget.postId, status: 'hidden' }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'Hide failed')
      await load()
      onActionDone?.()
      invalidateCounts()
      setHideConfirmPhase('success')
      toast.success('Post hidden')
      window.setTimeout(() => {
        setHidePostTarget(null)
        setHideConfirmPhase('confirm')
      }, 700)
    } catch (e: unknown) {
      setHideConfirmPhase('error')
      setHideConfirmError(e instanceof Error ? e.message : 'Hide failed')
      toast.error(e instanceof Error ? e.message : 'Hide failed')
    } finally {
      setActioningId(null)
    }
  }

  const requestStatus = (
    id: string,
    status: 'reviewed' | 'dismissed' | 'pending',
    kind?: 'post' | 'profile',
  ) => {
    setPendingAction({ id, status, kind })
    setConfirmPhase('confirm')
    setConfirmError(null)
  }

  const filters: ReportStatus[] = ['pending', 'reviewed', 'dismissed', 'all']

  return (
    <div>
      <AdminPageHeader title="Reports" description={headerDescription} />

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {filters.map((f) => (
          <AdminFilterChip key={f} active={filter === f} onClick={() => setFilter(f)}>
            {f}
          </AdminFilterChip>
        ))}
      </div>

      {error ? (
        <p style={{ fontFamily: uiFont, fontSize: '0.8rem', color: '#ff6060', marginBottom: 12 }}>{error}</p>
      ) : null}

      {loading ? (
        <AdminListPageSkeleton cards={3} />
      ) : reports.length === 0 ? (
        <AdminEmptyState>No reports in this filter.</AdminEmptyState>
      ) : (
        reports.map((r) => {
          const profile = isProfileReport(r)
          const postSnippet =
            (r.postText || '—').length > 140 ? (r.postText || '—').slice(0, 140) + '…' : r.postText || '—'
          const username = subjectUsername(r)
          const openHref = profile
            ? username
              ? `/profile/${username}`
              : undefined
            : r.postId
              ? `/post/${r.postId}`
              : undefined
          const reportedDate = r.createdAt
            ? new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
            : ''
          const statusTone = r.status === 'pending' ? 'pending' : r.status === 'reviewed' ? 'active' : 'ended'

          return (
            <AdminCard key={r.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <AdminStatusPill tone={statusTone}>{r.status}</AdminStatusPill>
                  {profile ? (
                    <AdminStatusPill tone="neutral">Profile</AdminStatusPill>
                  ) : (
                    <AdminStatusPill tone="neutral">Post</AdminStatusPill>
                  )}
                </div>
                {reportedDate ? (
                  <span style={{ fontFamily: uiFont, fontSize: '0.65rem', color: 'rgba(255,255,255,0.35)' }}>
                    Reported {reportedDate}
                  </span>
                ) : null}
              </div>
              <p
                style={{
                  fontFamily: headingFont,
                  fontSize: '0.95rem',
                  color: 'var(--text)',
                  margin: '0 0 8px',
                  lineHeight: 1.45,
                }}
              >
                &ldquo;{postSnippet}&rdquo;
              </p>
              <p style={{ fontFamily: uiFont, fontSize: '0.75rem', color: 'rgba(255,255,255,0.42)', margin: '0 0 14px' }}>
                Reason: <span style={{ color: 'var(--text)' }}>{r.reason}</span>
                {r.reasonNote ? <span style={{ color: 'rgba(255,255,255,0.35)' }}> ({r.reasonNote})</span> : null}
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                }}
              >
                {openHref ? (
                  <AdminActionButton href={openHref} variant="ghost">
                    {profile ? 'Open profile' : 'Open post'}
                  </AdminActionButton>
                ) : (
                  <AdminActionButton variant="ghost" disabled>
                    {profile ? 'Open profile' : 'Open post'}
                  </AdminActionButton>
                )}
                {!profile && r.postId && r.postStatus !== 'hidden' ? (
                  <AdminActionButton
                    variant="danger"
                    disabled={actioningId === r.postId}
                    onClick={() => {
                      setHidePostTarget({ postId: r.postId, snippet: postSnippet })
                      setHideConfirmPhase('confirm')
                      setHideConfirmError(null)
                    }}
                  >
                    Hide post
                  </AdminActionButton>
                ) : !profile && r.postId ? (
                  <AdminActionButton variant="ghost" disabled>
                    Hidden
                  </AdminActionButton>
                ) : (
                  <span />
                )}
                {r.status !== 'reviewed' ? (
                  <AdminActionButton
                    variant="primary"
                    disabled={actioningId === r.id}
                    onClick={() => requestStatus(r.id, 'reviewed', r.kind)}
                  >
                    Mark reviewed
                  </AdminActionButton>
                ) : (
                  <AdminActionButton variant="ghost" disabled>
                    Reviewed
                  </AdminActionButton>
                )}
                {r.status !== 'dismissed' ? (
                  <AdminActionButton
                    variant="ghost"
                    disabled={actioningId === r.id}
                    onClick={() => requestStatus(r.id, 'dismissed', r.kind)}
                  >
                    Dismiss
                  </AdminActionButton>
                ) : (
                  <AdminActionButton variant="ghost" disabled>
                    Dismissed
                  </AdminActionButton>
                )}
              </div>
            </AdminCard>
          )
        })
      )}

      <AdminApplicationConfirmModal
        open={pendingAction != null}
        title={
          pendingAction?.status === 'reviewed'
            ? 'Mark this report reviewed?'
            : pendingAction?.status === 'dismissed'
              ? 'Dismiss this report?'
              : 'Reopen this report?'
        }
        body={
          pendingAction?.status === 'reviewed'
            ? 'Updates the report status to reviewed. No message is sent to the reporter or subject.'
            : pendingAction?.status === 'dismissed'
              ? 'Dismisses the report without further action. No message is sent.'
              : 'Returns the report to pending for another review.'
        }
        confirmLabel={confirmPhase === 'success' ? 'Done' : pendingAction?.status === 'dismissed' ? 'Dismiss' : 'Confirm'}
        confirmTone={pendingAction?.status === 'dismissed' ? 'danger' : 'gold'}
        phase={confirmPhase}
        errorMessage={confirmError}
        onConfirm={() => {
          if (confirmPhase === 'success') {
            setPendingAction(null)
            setConfirmPhase('confirm')
            return
          }
          void runStatusUpdate()
        }}
        onCancel={() => {
          if (confirmPhase === 'loading') return
          setPendingAction(null)
          setConfirmPhase('confirm')
          setConfirmError(null)
        }}
      />

      <AdminApplicationConfirmModal
        open={hidePostTarget != null}
        title="Hide this post?"
        body="Sets the post status to hidden in the catalog. The author can still see it in some contexts."
        confirmLabel={hideConfirmPhase === 'success' ? 'Done' : 'Hide post'}
        confirmTone="danger"
        phase={hideConfirmPhase}
        errorMessage={hideConfirmError}
        onConfirm={() => {
          if (hideConfirmPhase === 'success') {
            setHidePostTarget(null)
            setHideConfirmPhase('confirm')
            return
          }
          void runHidePost()
        }}
        onCancel={() => {
          if (hideConfirmPhase === 'loading') return
          setHidePostTarget(null)
          setHideConfirmPhase('confirm')
          setHideConfirmError(null)
        }}
      />
    </div>
  )
}