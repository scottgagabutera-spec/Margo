'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { AdminOperatorCounts } from '@/lib/admin-operator-counts'

type AdminCountsContextValue = {
  counts: AdminOperatorCounts | null
  loading: boolean
  error: string | null
  refreshCounts: (opts?: { force?: boolean }) => Promise<void>
  invalidateCounts: () => void
}

const AdminCountsContext = createContext<AdminCountsContextValue | null>(null)

const CLIENT_STALE_MS = 30_000

export function AdminCountsProvider({ children }: { children: ReactNode }) {
  const [counts, setCounts] = useState<AdminOperatorCounts | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lastFetchRef = useRef(0)
  const inflightRef = useRef<Promise<void> | null>(null)

  const refreshCounts = useCallback(async (opts?: { force?: boolean }) => {
    const force = opts?.force === true
    const now = Date.now()
    if (!force && counts && now - lastFetchRef.current < CLIENT_STALE_MS) {
      return
    }
    if (inflightRef.current) {
      await inflightRef.current
      if (!force && counts && Date.now() - lastFetchRef.current < CLIENT_STALE_MS) return
    }

    setLoading(true)
    setError(null)
    const job = (async () => {
      try {
        const res = await fetch('/api/admin/counts', { credentials: 'include', cache: 'no-store' })
        const body = await res.json().catch(() => ({}))
        if (!res.ok) {
          const msg =
            typeof body.error === 'string' && body.error.trim()
              ? body.error.trim()
              : 'HTTP ' + res.status
          throw new Error(msg)
        }
        setCounts(body as AdminOperatorCounts)
        setError(null)
        lastFetchRef.current = Date.now()
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load counts')
      } finally {
        setLoading(false)
        inflightRef.current = null
      }
    })()
    inflightRef.current = job
    await job
  }, [counts])

  const invalidateCounts = useCallback(() => {
    lastFetchRef.current = 0
    void refreshCounts({ force: true })
  }, [refreshCounts])

  const value = useMemo(
    () => ({
      counts,
      loading,
      error,
      refreshCounts,
      invalidateCounts,
    }),
    [counts, loading, error, refreshCounts, invalidateCounts],
  )

  return <AdminCountsContext.Provider value={value}>{children}</AdminCountsContext.Provider>
}

export function useAdminCounts(): AdminCountsContextValue {
  const ctx = useContext(AdminCountsContext)
  if (!ctx) throw new Error('useAdminCounts requires AdminCountsProvider')
  return ctx
}