'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { adminFetch } from '@/components/admin/admin-shared'
import {
  parseOverviewPayload,
  type OverviewData,
  type OverviewGrowthData,
} from '@/components/admin/admin-overview-types'

type OverviewContextValue = {
  data: OverviewData | null
  loading: boolean
  error: string | null
  ensureOverview: () => Promise<void>
  growthDetailLoaded: boolean
  growthDetailLoading: boolean
  loadGrowthDetail: () => Promise<void>
  setOverviewFromLogin: (data: OverviewData | null) => void
}

const OverviewContext = createContext<OverviewContextValue | null>(null)

export function AdminOverviewProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<OverviewData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [growthDetailLoaded, setGrowthDetailLoaded] = useState(false)
  const [growthDetailLoading, setGrowthDetailLoading] = useState(false)

  const ensureOverview = useCallback(async () => {
    if (data) return
    setLoading(true)
    setError(null)
    try {
      const res = await adminFetch('/api/admin/session?overview=1&signupsByDay=0')
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || 'HTTP ' + res.status)
      const parsed = parseOverviewPayload(body.overview)
      if (!parsed) throw new Error('Invalid overview payload')
      setData(parsed)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load overview'
      setError(msg)
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [data])

  const loadGrowthDetail = useCallback(async () => {
    if (growthDetailLoaded || growthDetailLoading) return
    setGrowthDetailLoading(true)
    try {
      const res = await adminFetch('/api/admin/growth-signups')
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || 'Failed to load growth')
      const signupsByDay = Array.isArray(body.signupsByDay) ? body.signupsByDay : null
      if (!signupsByDay) throw new Error('Invalid growth payload')
      setData((prev) => {
        if (!prev) return prev
        const growth: OverviewGrowthData = {
          ...prev.growth,
          signupsByDay: signupsByDay as OverviewGrowthData['signupsByDay'],
          windowDays: typeof body.windowDays === 'number' ? body.windowDays : prev.growth.windowDays,
          timezone: typeof body.timezone === 'string' ? body.timezone : prev.growth.timezone,
        }
        return { ...prev, growth }
      })
      setGrowthDetailLoaded(true)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load growth'
      setError(msg)
    } finally {
      setGrowthDetailLoading(false)
    }
  }, [growthDetailLoaded, growthDetailLoading])

  const setOverviewFromLogin = useCallback((next: OverviewData | null) => {
    setData(next)
    setError(null)
    setLoading(false)
    setGrowthDetailLoaded(false)
  }, [])

  const value = useMemo(
    () => ({
      data,
      loading,
      error,
      ensureOverview,
      growthDetailLoaded,
      growthDetailLoading,
      loadGrowthDetail,
      setOverviewFromLogin,
    }),
    [
      data,
      loading,
      error,
      ensureOverview,
      growthDetailLoaded,
      growthDetailLoading,
      loadGrowthDetail,
      setOverviewFromLogin,
    ],
  )

  return <OverviewContext.Provider value={value}>{children}</OverviewContext.Provider>
}

export function useAdminOverview(): OverviewContextValue {
  const ctx = useContext(OverviewContext)
  if (!ctx) throw new Error('useAdminOverview requires AdminOverviewProvider')
  return ctx
}