'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { MemoryDetailView } from '@/components/memory-detail-view'
import { MemoryDetailPageSkeleton } from '@/components/margo-skeletons'
import { useDelayedSkeleton } from '@/hooks/useDelayedSkeleton'
import type { MemoryPublic, MemoryVisibility } from '@/lib/memory/types'
import { useRegisterNavBack } from '@/components/nav-back'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { MARGO_SITE_ORIGIN } from '@/lib/moment/site-origin'
import { toast } from 'sonner'
import { readStashedMemory, clearStashedMemory } from '@/lib/memory/detail-stash'
import { claimMemoryViewPost } from '@/lib/memory/view-post-once'
import { feedReturnFallbackHref } from '@/lib/feed-exit-nav'

type MemoryWithViews = MemoryPublic & { viewCount?: number }

export default function MemoryDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const id = params.id || ''
  const { requireAuth } = useAuthGate()

  const [memory, setMemory] = useState<MemoryWithViews | null>(() => (id ? readStashedMemory(id) : null))
  const [loading, setLoading] = useState(() => !(id && readStashedMemory(id)))
  const [error, setError] = useState<string | null>(null)
  const [resonateBusy, setResonateBusy] = useState(false)
  const showPageSkeleton = useDelayedSkeleton(loading && !memory)

  const loadFull = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/memories/${id}`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Not found')
      setMemory((data as { memory: MemoryWithViews }).memory)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Not found')
      if (!readStashedMemory(id)) setMemory(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (readStashedMemory(id)) {
      return
    }
    void loadFull()
  }, [id, loadFull])

  useRegisterNavBack({ preferHistory: true, fallbackHref: feedReturnFallbackHref() })

  const recordView = useCallback(() => {
    if (!id || !claimMemoryViewPost(id)) return
    void (async () => {
      try {
        const { getMargoSessionId } = await import('@/lib/engagement/session')
        const res = await fetch(`/api/memories/${id}/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: getMargoSessionId() }),
        })
        if (!res.ok) return
        const data = (await res.json().catch(() => ({}))) as { viewCount?: number }
        if (data.viewCount != null) {
          setMemory((m) => (m ? { ...m, viewCount: data.viewCount ?? 0 } : m))
        }
      } catch {
        /* */
      }
    })()
  }, [id])

  const toggleResonate = async () => {
    if (!memory || resonateBusy) return
    if (!requireAuth()) return
    setResonateBusy(true)
    const prev = memory.viewerResonated
    const prevCount = memory.resonateCount
    setMemory({
      ...memory,
      viewerResonated: !prev,
      resonateCount: Math.max(0, prevCount + (prev ? -1 : 1)),
    })
    try {
      const res = await fetch(`/api/memories/${memory.id}/resonate`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Could not resonate')
      const fresh = (data as { memory?: MemoryWithViews }).memory
      if (fresh) setMemory(fresh)
    } catch {
      setMemory({ ...memory, viewerResonated: prev, resonateCount: prevCount })
      toast.error('Could not resonate')
    } finally {
      setResonateBusy(false)
    }
  }

  const patchVisibility = async (v: MemoryVisibility) => {
    if (!memory?.isOwner) return
    try {
      const res = await fetch(`/api/memories/${memory.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility: v }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Could not update')
      if ((data as { memory?: MemoryPublic }).memory) {
        setMemory((data as { memory: MemoryWithViews }).memory)
        toast('Visibility updated')
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not update')
    }
  }

  const deleteMemory = async () => {
    if (!memory?.isOwner) return
    try {
      const res = await fetch(`/api/memories/${memory.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Could not delete')
      const { clearFeedMemoriesFeedCache } = await import('@/lib/feed-memories-feed-client')
      clearFeedMemoriesFeedCache()
      clearStashedMemory(memory.id)
      toast('Memory removed')
      router.replace('/feed')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete')
    }
  }

  const shareMemory = async () => {
    if (!memory) return
    const url = `${MARGO_SITE_ORIGIN}/memory/${memory.id}`
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: memory.title, url })
        return
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return
      }
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url)
        toast('Link copied')
      } catch {
        toast.error('Could not share')
      }
    }
  }

  if (showPageSkeleton) {
    return <MemoryDetailPageSkeleton />
  }

  if (!memory && loading) {
    return (
      <div
        className="margo-memory-detail-page"
        style={{ minHeight: '100dvh', background: 'var(--bg)' }}
        aria-busy="true"
        aria-label="Loading memory"
      />
    )
  }

  if ((error && !memory) || !memory) {
    return (
      <div style={{ minHeight: '100dvh', background: 'var(--bg)', padding: 'calc(var(--nav-height, 72px) + 24px) 24px' }}>
        <p style={{ color: 'var(--text-muted)' }}>{error || 'Not found'}</p>
      </div>
    )
  }

  return (
    <div className="margo-memory-detail-page margo-memory-detail-page--enter">
    <MemoryDetailView
      memory={memory}
      onMemoryChange={setMemory}
      onReplyPosted={() => {
        setMemory((m) =>
          m ? { ...m, lyricBackCount: (m.lyricBackCount ?? 0) + 1 } : m,
        )
      }}
      onRecordView={recordView}
      onShare={() => void shareMemory()}
      onDelete={() => void deleteMemory()}
      onPatchVisibility={(v) => void patchVisibility(v)}
      resonateBusy={resonateBusy}
      onToggleResonate={() => void toggleResonate()}
    />
    </div>
  )
}