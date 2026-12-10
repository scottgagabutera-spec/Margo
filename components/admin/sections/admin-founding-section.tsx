'use client'

import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { AdminApplicationConfirmModal } from '@/components/admin-application-confirm-modal'
import { AdminSectionHeader } from '@/components/admin/admin-section-header'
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

  const [searchUsername, setSearchUsername] = useState('')
  const [searchBusy, setSearchBusy] = useState(false)
  const [searchResult, setSearchResult] = useState<{
    found: boolean
    profile?: { id: string; username: string; display_name: string | null }
    enrollment?: { status: string; joined_at: string; source: string | null; notes: string | null } | null
  } | null>(null)

  const [activateSource, setActivateSource] = useState('')
  const [activateNotes, setActivateNotes] = useState('')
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
      else if (counts) setTotalRows(counts.founding_enrolled)
    } catch (e: unknown) {
      setListError(e instanceof Error ? e.message : 'Failed to load founders')
      setRows([])
    } finally {
      setListLoading(false)
    }
  }, [page, counts, statusFilter])

  useEffect(() => {
    void loadList()
  }, [loadList])

  useEffect(() => {
    setPage(0)
  }, [statusFilter])

  const rosterTotal =
    statusFilter === 'all'
      ? counts?.founding_enrolled ?? totalRows
      : totalRows
  const pageCount = Math.max(1, Math.ceil(rosterTotal / PAGE_SIZE))
  const pageRows = rows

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

  const runSearch = useCallback(async () => {
    const q = searchUsername.trim().replace(/^@/, '')
    if (!q) {
      setSearchResult(null)
      setActionMessage(null)
      return
    }
    setSearchBusy(true)
    setActionMessage(null)
    setSearchResult(null)
    try {
      const res = await adminFetch(
        '/api/admin/founding-creators?username=' + encodeURIComponent(q),
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setSearchResult(null)
        setActionMessage(typeof body.error === 'string' ? body.error : 'Search failed')
        return
      }
      setSearchResult(body)
    } finally {
      setSearchBusy(false)
    }
  }, [searchUsername])

  const enrollFounder = useCallback(async () => {
    const q = searchUsername.trim().replace(/^@/, '')
    if (!q) return
    setActionBusy(true)
    setActionMessage(null)
    setConfirmPhase('loading')
    setConfirmError(null)
    try {
      const res = await adminFetch('/api/admin/founding-creators', {
        method: 'POST',
        body: JSON.stringify({
          username: q,
          source: activateSource.trim() || null,
          notes: activateNotes.trim() || null,
        }),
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
      await runSearch()
      invalidateCounts()
    } finally {
      setActionBusy(false)
    }
  }, [searchUsername, activateSource, activateNotes, loadList, runSearch, invalidateCounts])

  const endFounder = useCallback(async () => {
    const q = searchUsername.trim().replace(/^@/, '')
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
      await runSearch()
      invalidateCounts()
    } finally {
      setActionBusy(false)
    }
  }, [searchUsername, loadList, runSearch, invalidateCounts])

  const previewTestReset = useCallback(async () => {
    const profileId = searchResult?.profile?.id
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
  }, [searchResult?.profile?.id])

  const executeTestReset = useCallback(async () => {
    const profileId = searchResult?.profile?.id
    const username = searchResult?.profile?.username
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
      await runSearch()
    } finally {
      setResetBusy(false)
    }
  }, [searchResult?.profile?.id, searchResult?.profile?.username, resetConfirmUsername, loadList, runSearch])

  const chip = (active: boolean) => ({
    ...S.ghostBtn,
    color: active ? 'var(--gold)' : 'rgba(255,255,255,0.35)',
    borderColor: active ? 'var(--gold-border)' : 'rgba(255,255,255,0.1)',
  })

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

  const renderMemberCard = (r: FounderRow) => (
    <div key={r.username} style={{ ...S.card, marginBottom: '10px' }}>
      <p style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.85rem', color: 'var(--text)', margin: '0 0 8px' }}>
        @{r.username}
      </p>
      <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px', fontSize: '0.72rem' }}>
        <dt style={{ color: 'rgba(255,255,255,0.35)', fontFamily: 'var(--font-lora), serif', textTransform: 'uppercase', fontSize: '0.55rem' }}>Status</dt>
        <dd style={{ margin: 0, color: 'rgba(255,255,255,0.75)' }}>{r.status}</dd>
        <dt style={{ color: 'rgba(255,255,255,0.35)', fontFamily: 'var(--font-lora), serif', textTransform: 'uppercase', fontSize: '0.55rem' }}>Weeks</dt>
        <dd style={{ margin: 0 }}>{r.weeks_completed ?? '—'}</dd>
        <dt style={{ color: 'rgba(255,255,255,0.35)', fontFamily: 'var(--font-lora), serif', textTransform: 'uppercase', fontSize: '0.55rem' }}>Last post</dt>
        <dd style={{ margin: 0 }}>{r.last_post_at ? new Date(r.last_post_at).toLocaleDateString() : '—'}</dd>
        <dt style={{ color: 'rgba(255,255,255,0.35)', fontFamily: 'var(--font-lora), serif', textTransform: 'uppercase', fontSize: '0.55rem' }}>Benefits</dt>
        <dd style={{ margin: 0 }}>{r.benefits_active ? 'On' : 'Off'}</dd>
        {r.joined_at ? (
          <>
            <dt style={{ color: 'rgba(255,255,255,0.35)', fontFamily: 'var(--font-lora), serif', textTransform: 'uppercase', fontSize: '0.55rem' }}>Joined</dt>
            <dd style={{ margin: 0 }}>{new Date(r.joined_at).toLocaleDateString()}</dd>
          </>
        ) : null}
      </dl>
    </div>
  )

  return (
    <div>
      <AdminSectionHeader
        title="Founding Creators"
        description={`${rosterTotal} member${rosterTotal === 1 ? '' : 's'}${statusFilter !== 'all' ? ` (${statusFilter})` : ''}. Search, filter, and review the roster.`}
        showBackOnMobile={false}
      />

      <div style={{ ...S.card, marginBottom: '14px', padding: '14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '12px' }}>
          <input
            type="search"
            placeholder="Search @username"
            value={searchUsername}
            onChange={(e) => setSearchUsername(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void runSearch()
            }}
            style={{
              flex: '1 1 140px',
              minWidth: 0,
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.12)',
              background: 'rgba(0,0,0,0.25)',
              color: 'rgba(255,255,255,0.85)',
              fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
              fontSize: '0.78rem',
            }}
          />
          <button
            type="button"
            disabled={searchBusy}
            onClick={() => { void runSearch() }}
            style={{ ...S.btn, opacity: searchBusy ? 0.6 : 1 }}
          >
            {searchBusy ? 'Searching…' : 'Search'}
          </button>
        </div>

        {searchResult?.found === false ? (
          <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem', margin: 0 }}>
            No profile for that username.
          </p>
        ) : null}

        {searchResult?.found && searchResult.profile ? (
          <div style={{ marginTop: '12px' }}>
            <p style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', fontSize: '0.78rem', color: 'rgba(255,255,255,0.8)', margin: 0 }}>
              @{searchResult.profile.username}
              {searchResult.profile.display_name ? ` · ${searchResult.profile.display_name}` : ''}
            </p>
            <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.72rem', color: 'rgba(255,255,255,0.45)', margin: '6px 0 10px' }}>
              {searchResult.enrollment
                ? `Enrolled · status ${searchResult.enrollment.status}${searchResult.enrollment.joined_at ? ` · joined ${new Date(searchResult.enrollment.joined_at).toLocaleDateString()}` : ''}`
                : 'Not enrolled in founding program'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
              <input
                type="text"
                placeholder="Source (optional)"
                value={activateSource}
                onChange={(e) => setActivateSource(e.target.value)}
                style={{
                  flex: '1 1 120px',
                  minWidth: 0,
                  padding: '7px 9px',
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(0,0,0,0.2)',
                  color: 'rgba(255,255,255,0.8)',
                  fontSize: '0.72rem',
                }}
              />
              <input
                type="text"
                placeholder="Notes (optional)"
                value={activateNotes}
                onChange={(e) => setActivateNotes(e.target.value)}
                style={{
                  flex: '2 1 160px',
                  minWidth: 0,
                  padding: '7px 9px',
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(0,0,0,0.2)',
                  color: 'rgba(255,255,255,0.8)',
                  fontSize: '0.72rem',
                }}
              />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button
                type="button"
                disabled={actionBusy || !searchResult.profile}
                onClick={() => {
                  setConfirmPhase('confirm')
                  setConfirmError(null)
                  setConfirmKind('activate')
                }}
                style={{ ...S.btn, opacity: actionBusy || !searchResult.profile ? 0.5 : 1 }}
              >
                Activate
              </button>
              <button
                type="button"
                disabled={actionBusy || !searchResult.enrollment}
                onClick={() => {
                  setConfirmPhase('confirm')
                  setConfirmError(null)
                  setConfirmKind('end')
                }}
                style={{ ...S.dangerBtn, opacity: actionBusy || !searchResult.enrollment ? 0.5 : 1 }}
              >
                End
              </button>
            </div>
          </div>
        ) : null}

        {actionMessage ? (
          <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.72rem', color: 'var(--gold)', margin: '10px 0 0' }}>
            {actionMessage}
          </p>
        ) : null}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '14px' }}>
        {(['all', 'active', 'ended'] as const).map((f) => (
          <button key={f} type="button" onClick={() => setStatusFilter(f)} style={chip(statusFilter === f)}>
            {f}
          </button>
        ))}
        <button
          type="button"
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
          style={{ ...S.ghostBtn, marginLeft: 'auto', opacity: rosterTotal === 0 || listLoading ? 0.5 : 1 }}
        >
          Export CSV
        </button>
      </div>

      {listLoading ? (
        <AdminListPageSkeleton cards={2} />
      ) : listError ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: '#ff6060', fontSize: '0.85rem', padding: '12px 0' }}>
          Could not load roster: {listError}
        </p>
      ) : pageRows.length === 0 ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem' }}>
          {rosterTotal === 0 ? 'No enrolled founders yet.' : 'No members match this filter.'}
        </p>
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
              {pageRows.map((r) => (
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
        <div>{pageRows.map(renderMemberCard)}</div>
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
        searchResult={searchResult}
        resetBusy={resetBusy}
        resetDryRun={resetDryRun}
        resetConfirmUsername={resetConfirmUsername}
        onResetConfirmUsername={setResetConfirmUsername}
        onPreview={() => void previewTestReset()}
        onExecute={() => void executeTestReset()}
      />

      <AdminApplicationConfirmModal
        open={confirmKind != null}
        title={confirmKind === 'end' ? `End @${searchUsername.trim().replace(/^@/, '')}?` : `Activate @${searchUsername.trim().replace(/^@/, '')}?`}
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
  searchResult,
  resetBusy,
  resetDryRun,
  resetConfirmUsername,
  onResetConfirmUsername,
  onPreview,
  onExecute,
}: {
  open: boolean
  onToggle: () => void
  searchResult: { found: boolean; profile?: { id: string; username: string } } | null
  resetBusy: boolean
  resetDryRun: { counts: Record<string, number> } | null
  resetConfirmUsername: string
  onResetConfirmUsername: (v: string) => void
  onPreview: () => void
  onExecute: () => void
}) {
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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
            <button
              type="button"
              disabled={resetBusy || !searchResult?.profile?.id}
              onClick={onPreview}
              style={{ ...S.ghostBtn, opacity: resetBusy || !searchResult?.profile?.id ? 0.5 : 1 }}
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
              disabled={resetBusy || !resetDryRun}
              onClick={onExecute}
              style={{ ...S.dangerBtn, opacity: resetBusy || !resetDryRun ? 0.5 : 1 }}
            >
              Execute test reset
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}