'use client'

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { AdminApplicationConfirmModal } from '@/components/admin-application-confirm-modal'
import {
  AdminActionButton,
  AdminCard,
  AdminEmptyState,
  AdminFilterChip,
  AdminPageHeader,
  AdminStatusPill,
} from '@/components/admin/admin-ui-kit'
import { useAdminCounts } from '@/components/admin/admin-counts-context'
import { AdminListPageSkeleton } from '@/components/admin/admin-skeletons'
import { adminFetch, adminStyles as S } from '@/components/admin/admin-shared'

const PAGE_SIZE = 25

type FounderRow = {
  username: string
  status: string
  weeks_completed: number | null
  last_post_at: string | null
  benefits_active: boolean | null
  joined_at?: string | null
}

type StatusFilter = 'all' | 'active' | 'ended'

type ConfirmKind = 'activate' | 'end'

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function downloadCsv(rows: FounderRow[], filename: string) {
  const header = ['username', 'status', 'joined_at', 'weeks_completed', 'last_post_at', 'benefits_active']
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [
        csvEscape(r.username),
        csvEscape(r.status),
        csvEscape(r.joined_at ?? ''),
        csvEscape(r.weeks_completed == null ? '' : String(r.weeks_completed)),
        csvEscape(r.last_post_at ?? ''),
        csvEscape(r.benefits_active ? 'true' : 'false'),
      ].join(','),
    ),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function AdminFoundingSection() {
  const { counts, invalidateCounts } = useAdminCounts()
  const [totalRows, setTotalRows] = useState(0)
  const [rows, setRows] = useState<FounderRow[]>([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [page, setPage] = useState(0)
  const [wideLayout, setWideLayout] = useState(false)

  const [listSearch, setListSearch] = useState('')
  const [actionUsername, setActionUsername] = useState<string | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionMessage, setActionMessage] = useState<string | null>(null)

  const [confirmKind, setConfirmKind] = useState<ConfirmKind | null>(null)
  const [confirmPhase, setConfirmPhase] = useState<'confirm' | 'loading' | 'success' | 'error'>('confirm')
  const [confirmError, setConfirmError] = useState<string | null>(null)

  const [testToolsOpen, setTestToolsOpen] = useState(false)
  const [resetConfirmUsername, setResetConfirmUsername] = useState('')
  const [resetDryRun, setResetDryRun] = useState<{ counts: Record<string, number> } | null>(null)
  const [resetBusy, setResetBusy] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 801px)')
    const apply = () => setWideLayout(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  const loadList = useCallback(async () => {
    setListLoading(true)
    setListError(null)
    try {
      const offset = page * PAGE_SIZE
      const res = await adminFetch(
        `/api/admin/founding-creators?offset=${offset}&limit=${PAGE_SIZE}&status=${encodeURIComponent(statusFilter)}`,
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setListError(typeof body.error === 'string' ? body.error : 'Failed to load founders')
        setRows([])
        return
      }
      setRows(Array.isArray(body.rows) ? body.rows : [])
      if (typeof body.total === 'number') setTotalRows(body.total)
      else setTotalRows(0)
    } catch (e: unknown) {
      setListError(e instanceof Error ? e.message : 'Failed to load founders')
      setRows([])
    } finally {
      setListLoading(false)
    }
  }, [page, statusFilter])

  useEffect(() => {
    void loadList()
  }, [loadList])

  useEffect(() => {
    setPage(0)
  }, [statusFilter])

  const rosterTotal = totalRows
  const pageCount = Math.max(1, Math.ceil(rosterTotal / PAGE_SIZE))
  const pageRows = rows
  const visibleRows = useMemo(() => {
    const q = listSearch.trim().replace(/^@/, '').toLowerCase()
    if (!q) return pageRows
    return pageRows.filter((r) => r.username.toLowerCase().includes(q))
  }, [pageRows, listSearch])

  const fetchAllFilteredRows = useCallback(async (): Promise<FounderRow[]> => {
    const acc: FounderRow[] = []
    let offset = 0
    const limit = 100
    for (;;) {
      const res = await adminFetch(
        `/api/admin/founding-creators?offset=${offset}&limit=${limit}&status=${encodeURIComponent(statusFilter)}`,
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to load founders for export')
      }
      const chunk = Array.isArray(body.rows) ? (body.rows as FounderRow[]) : []
      acc.push(...chunk)
      const total = typeof body.total === 'number' ? body.total : acc.length
      if (acc.length >= total || chunk.length < limit) break
      offset += limit
    }
    return acc
  }, [statusFilter])

  const enrollFounder = useCallback(async () => {
    const q = actionUsername?.trim().replace(/^@/, '')
    if (!q) return
    setActionBusy(true)
    setActionMessage(null)
    setConfirmPhase('loading')
    setConfirmError(null)
    try {
      const res = await adminFetch('/api/admin/founding-creators', {
        method: 'POST',
        body: JSON.stringify({ username: q, source: null, notes: null }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg = typeof body.error === 'string' ? body.error : 'Activate failed'
        setConfirmPhase('error')
        setConfirmError(msg)
        setActionMessage(msg)
        return
      }
      setConfirmPhase('success')
      setActionMessage(
        typeof body.message === 'string'
          ? body.message
          : `Activated @${body.username ?? q}`,
      )
      await loadList()
      invalidateCounts()
    } finally {
      setActionBusy(false)
    }
  }, [actionUsername, loadList, invalidateCounts])

  const endFounder = useCallback(async () => {
    const q = actionUsername?.trim().replace(/^@/, '')
    if (!q) return
    setActionBusy(true)
    setActionMessage(null)
    setConfirmPhase('loading')
    setConfirmError(null)
    try {
      const res = await adminFetch('/api/admin/founding-creators', {
        method: 'PATCH',
        body: JSON.stringify({ username: q }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg = typeof body.error === 'string' ? body.error : 'End failed'
        setConfirmPhase('error')
        setConfirmError(msg)
        setActionMessage(msg)
        return
      }
      setConfirmPhase('success')
      setActionMessage(
        typeof body.message === 'string'
          ? body.message
          : `Ended program for @${body.username ?? q}`,
      )
      await loadList()
      invalidateCounts()
    } finally {
      setActionBusy(false)
    }
  }, [actionUsername, loadList, invalidateCounts])

  const previewTestReset = useCallback(async (profileId: string) => {
    if (!profileId) return
    setResetBusy(true)
    setActionMessage(null)
    setResetDryRun(null)
    try {
      const res = await adminFetch('/api/admin/test-account-reset', {
        method: 'POST',
        body: JSON.stringify({ profileId, dryRun: true }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setActionMessage(typeof body.error === 'string' ? body.error : 'Reset preview failed')
        return
      }
      setResetDryRun({ counts: body.counts || {} })
      setActionMessage('Dry run ready. Type username below to confirm execute.')
    } finally {
      setResetBusy(false)
    }
  }, [])

  const executeTestReset = useCallback(async (profileId: string, username: string) => {
    if (!profileId || !username) return
    setResetBusy(true)
    setActionMessage(null)
    try {
      const res = await adminFetch('/api/admin/test-account-reset', {
        method: 'POST',
        body: JSON.stringify({
          profileId,
          dryRun: false,
          confirmUsername: resetConfirmUsername.trim().replace(/^@/, ''),
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setActionMessage(typeof body.error === 'string' ? body.error : 'Reset failed')
        return
      }
      setResetDryRun(null)
      setResetConfirmUsername('')
      setActionMessage(`Test reset complete for @${body.username ?? username}`)
      await loadList()
    } finally {
      setResetBusy(false)
    }
  }, [resetConfirmUsername, loadList])

  const founderIsActive = (status: string) => status === 'active' || status === 'sealed'

  const th: CSSProperties = {
    fontFamily: 'var(--font-lora), serif',
    fontSize: '0.55rem',
    color: 'rgba(255,255,255,0.35)',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    textAlign: 'left',
    padding: '8px 10px',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
  }
  const td: CSSProperties = {
    fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
    fontSize: '0.72rem',
    color: 'rgba(255,255,255,0.75)',
    padding: '8px 10px',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
  }

  const statCell = (label: string, value: string) => (
    <div style={{ minWidth: 0 }}>
      <p style={{ margin: 0, fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.5rem', color: 'rgba(255,255,255,0.32)', letterSpacing: '1px', textTransform: 'uppercase' }}>
        {label}
      </p>
      <p style={{ margin: '4px 0 0', fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.8rem', color: 'var(--text)' }}>
        {value}
      </p>
    </div>
  )

  const renderMemberCard = (r: FounderRow) => {
    const active = founderIsActive(r.status)
    const ended = r.status === 'ended'
    const statusTone = active ? 'active' : ended ? 'ended' : 'pending'
    const lastPost = r.last_post_at
      ? (() => {
          const d = new Date(r.last_post_at)
          const days = Math.floor((Date.now() - d.getTime()) / 86400000)
          return days <= 0 ? 'Today' : `${days}d`
        })()
      : 'None'
    return (
      <AdminCard key={r.username}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
          <p style={{ margin: 0, fontFamily: 'var(--font-lora), serif', fontSize: '0.95rem', color: 'var(--text)' }}>
            @{r.username}
          </p>
          <AdminStatusPill tone={statusTone}>{active ? 'Active' : ended ? 'Ended' : r.status}</AdminStatusPill>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, marginBottom: 14 }}>
          {statCell('Weeks', r.weeks_completed != null ? `${r.weeks_completed} of 20` : '—')}
          {statCell('Last post', lastPost)}
          {statCell('Benefits', r.benefits_active ? 'On' : 'Off')}
          {statCell('Joined', r.joined_at ? new Date(r.joined_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—')}
        </div>
        {active ? (
          <AdminActionButton
            variant="danger"
            fullWidth
            disabled={actionBusy}
            onClick={() => {
              setActionUsername(r.username)
              setConfirmKind('end')
              setConfirmPhase('confirm')
              setConfirmError(null)
            }}
          >
            End
          </AdminActionButton>
        ) : ended ? (
          <AdminActionButton
            variant="primary"
            fullWidth
            disabled={actionBusy}
            onClick={() => {
              setActionUsername(r.username)
              setConfirmKind('activate')
              setConfirmPhase('confirm')
              setConfirmError(null)
            }}
          >
            Activate
          </AdminActionButton>
        ) : null}
      </AdminCard>
    )
  }

  return (
    <div>
      <AdminPageHeader
        title="Founding Creators"
        description={`${rosterTotal} member${rosterTotal === 1 ? '' : 's'}. Actions on every row.`}
      />

      {actionMessage ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.72rem', color: 'var(--gold)', margin: '0 0 12px' }}>
          {actionMessage}
        </p>
      ) : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        {(['all', 'active', 'ended'] as const).map((f) => (
          <AdminFilterChip key={f} active={statusFilter === f} onClick={() => setStatusFilter(f)}>
            {f === 'all' ? `All ${rosterTotal}` : f === 'active' ? 'Active' : 'Ended'}
          </AdminFilterChip>
        ))}
        <input
          type="search"
          placeholder="Search @username"
          value={listSearch}
          onChange={(e) => setListSearch(e.target.value)}
          style={{
            flex: '1 1 140px',
            minWidth: 0,
            minHeight: 44,
            padding: '0 12px',
            borderRadius: 12,
            border: '1px solid rgba(255,255,255,0.12)',
            background: 'rgba(0,0,0,0.25)',
            color: 'rgba(255,255,255,0.85)',
            fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
            fontSize: '0.78rem',
            marginLeft: 'auto',
          }}
        />
        <AdminActionButton
          variant="ghost"
          onClick={() => {
            void (async () => {
              try {
                const all = await fetchAllFilteredRows()
                downloadCsv(all, `founding-${statusFilter}-${new Date().toISOString().slice(0, 10)}.csv`)
              } catch (e: unknown) {
                setListError(e instanceof Error ? e.message : 'Export failed')
              }
            })()
          }}
          disabled={rosterTotal === 0 || listLoading}
        >
          Export CSV
        </AdminActionButton>
      </div>

      {listLoading ? (
        <AdminListPageSkeleton cards={2} />
      ) : listError ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: '#ff6060', fontSize: '0.85rem', padding: '12px 0' }}>
          Could not load roster: {listError}
        </p>
      ) : visibleRows.length === 0 ? (
        <AdminEmptyState>
          {rosterTotal === 0 ? 'No enrolled founders yet.' : 'No members match this filter.'}
        </AdminEmptyState>
      ) : wideLayout ? (
        <div style={{ ...S.card, marginBottom: 0, overflowX: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={th}>Username</th>
                <th style={th}>Status</th>
                <th style={th}>Weeks</th>
                <th style={th}>Last post</th>
                <th style={th}>Benefits</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((r) => (
                <tr key={r.username}>
                  <td style={td}>@{r.username}</td>
                  <td style={td}>{r.status}</td>
                  <td style={td}>{r.weeks_completed ?? '—'}</td>
                  <td style={td}>{r.last_post_at ? new Date(r.last_post_at).toLocaleDateString() : '—'}</td>
                  <td style={td}>{r.benefits_active ? 'On' : 'Off'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div>{visibleRows.map(renderMemberCard)}</div>
      )}

      {rosterTotal > PAGE_SIZE ? (
        <div style={{ display: 'flex', gap: '8px', marginTop: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            disabled={page <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            style={{ ...S.ghostBtn, opacity: page <= 0 ? 0.4 : 1 }}
          >
            Previous
          </button>
          <span style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.72rem', color: 'rgba(255,255,255,0.4)' }}>
            Page {page + 1} of {pageCount}
          </span>
          <button
            type="button"
            disabled={page >= pageCount - 1}
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            style={{ ...S.ghostBtn, opacity: page >= pageCount - 1 ? 0.4 : 1 }}
          >
            Next
          </button>
        </div>
      ) : null}

      <TestToolsPanel
        open={testToolsOpen}
        onToggle={() => setTestToolsOpen((v) => !v)}
        resetBusy={resetBusy}
        resetDryRun={resetDryRun}
        resetConfirmUsername={resetConfirmUsername}
        onResetConfirmUsername={setResetConfirmUsername}
        onPreview={previewTestReset}
        onExecute={executeTestReset}
      />

      <AdminApplicationConfirmModal
        open={confirmKind != null}
        title={confirmKind === 'end' ? `End @${actionUsername ?? ''}?` : `Activate @${actionUsername ?? ''}?`}
        body={
          confirmKind === 'end'
            ? 'Sends a membership ended message and notification to this member.'
            : 'Sends a welcome message and notification to this member.'
        }
        confirmLabel={confirmPhase === 'success' ? 'Done' : 'Confirm'}
        confirmTone={confirmKind === 'end' ? 'danger' : 'gold'}
        phase={confirmPhase}
        errorMessage={confirmError}
        onConfirm={() => {
          if (confirmPhase === 'success') {
            setConfirmKind(null)
            setConfirmPhase('confirm')
            return
          }
          if (confirmKind === 'activate') void enrollFounder()
          else if (confirmKind === 'end') void endFounder()
        }}
        onCancel={() => {
          if (confirmPhase === 'loading') return
          setConfirmKind(null)
          setConfirmPhase('confirm')
          setConfirmError(null)
        }}
      />
    </div>
  )
}

function TestToolsPanel({
  open,
  onToggle,
  resetBusy,
  resetDryRun,
  resetConfirmUsername,
  onResetConfirmUsername,
  onPreview,
  onExecute,
}: {
  open: boolean
  onToggle: () => void
  resetBusy: boolean
  resetDryRun: { counts: Record<string, number> } | null
  resetConfirmUsername: string
  onResetConfirmUsername: (v: string) => void
  onPreview: (profileId: string) => void
  onExecute: (profileId: string, username: string) => void
}) {
  const [toolSearch, setToolSearch] = useState('')
  const [toolBusy, setToolBusy] = useState(false)
  const [toolProfile, setToolProfile] = useState<{ id: string; username: string } | null>(null)

  const resolveProfile = async () => {
    const q = toolSearch.trim().replace(/^@/, '')
    if (!q) {
      setToolProfile(null)
      return
    }
    setToolBusy(true)
    try {
      const res = await adminFetch('/api/admin/founding-creators?username=' + encodeURIComponent(q))
      const body = await res.json().catch(() => ({}))
      if (body.found && body.profile?.id) {
        setToolProfile({ id: body.profile.id as string, username: body.profile.username as string })
      } else {
        setToolProfile(null)
      }
    } finally {
      setToolBusy(false)
    }
  }

  return (
    <div style={{ marginTop: '32px', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '16px' }}>
      <button type="button" onClick={onToggle} style={{ ...S.ghostBtn, width: '100%', textAlign: 'left' }}>
        {open ? '−' : '+'} Test tools (allowlist only)
      </button>
      {open ? (
        <div style={{ ...S.card, marginTop: '12px' }}>
          <p style={{
            fontFamily: 'var(--font-lora), serif',
            fontSize: '0.68rem',
            color: 'rgba(255,255,255,0.4)',
            margin: '0 0 10px',
            lineHeight: 1.45,
          }}>
            Clears founding rows, event keys, notifications, and messages for the searched profile only. Not full account deletion.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
            <input
              type="search"
              placeholder="Lookup @username for reset"
              value={toolSearch}
              onChange={(e) => setToolSearch(e.target.value)}
              style={{ ...S.input, flex: '1 1 140px', minWidth: 0, minHeight: 44, borderRadius: 12 }}
            />
            <button type="button" disabled={toolBusy} onClick={() => void resolveProfile()} style={{ ...S.ghostBtn, minHeight: 44, opacity: toolBusy ? 0.6 : 1 }}>
              Lookup
            </button>
            <button
              type="button"
              disabled={resetBusy || !toolProfile?.id}
              onClick={() => toolProfile && onPreview(toolProfile.id)}
              style={{ ...S.ghostBtn, minHeight: 44, opacity: resetBusy || !toolProfile?.id ? 0.5 : 1 }}
            >
              Dry run counts
            </button>
          </div>
          {resetDryRun ? (
            <pre style={{
              fontFamily: 'var(--font-geist-mono), monospace',
              fontSize: '0.65rem',
              color: 'rgba(255,255,255,0.55)',
              margin: '0 0 10px',
              whiteSpace: 'pre-wrap',
            }}>
              {JSON.stringify(resetDryRun.counts, null, 2)}
            </pre>
          ) : null}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="Type username to confirm execute"
              value={resetConfirmUsername}
              onChange={(e) => onResetConfirmUsername(e.target.value)}
              style={{
                flex: '1 1 160px',
                minWidth: 0,
                padding: '7px 9px',
                borderRadius: 8,
                border: '1px solid rgba(255,96,96,0.25)',
                background: 'rgba(0,0,0,0.2)',
                color: 'rgba(255,255,255,0.85)',
                fontSize: '0.72rem',
              }}
            />
            <button
              type="button"
              disabled={resetBusy || !resetDryRun || !toolProfile}
              onClick={() => toolProfile && onExecute(toolProfile.id, toolProfile.username)}
              style={{ ...S.dangerBtn, opacity: resetBusy || !resetDryRun || !toolProfile ? 0.5 : 1 }}
            >
              Execute test reset
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}