'use client'

import { useState } from 'react'
import { MemoryIconHeart } from '@/components/memory-ui-icons'
import { useAuthGate } from '@/components/supabase-auth-provider'
import type { MemoryPublic } from '@/lib/memory/types'
import { formatCount } from '@/lib/format-count'
import { toast } from 'sonner'

export function MemoryResonateButton({
  memory,
  onMemoryChange,
  compact = false,
  overlay = false,
}: {
  memory: MemoryPublic
  onMemoryChange: (next: MemoryPublic) => void
  compact?: boolean
  overlay?: boolean
}) {
  const { requireAuth } = useAuthGate()
  const [busy, setBusy] = useState(false)

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (busy) return
    if (!requireAuth()) return
    setBusy(true)
    const prev = memory.viewerResonated
    const prevCount = memory.resonateCount
    onMemoryChange({
      ...memory,
      viewerResonated: !prev,
      resonateCount: Math.max(0, prevCount + (prev ? -1 : 1)),
    })
    try {
      const res = await fetch(`/api/memories/${memory.id}/resonate`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Could not resonate')
      const fresh = (data as { memory?: MemoryPublic }).memory
      if (fresh) onMemoryChange(fresh)
      const { clearFeedMemoriesFeedCache } = await import('@/lib/feed-memories-feed-client')
      clearFeedMemoriesFeedCache()
    } catch {
      onMemoryChange({ ...memory, viewerResonated: prev, resonateCount: prevCount })
      toast.error('Could not resonate')
    } finally {
      setBusy(false)
    }
  }

  const iconSize = overlay ? 20 : compact ? 14 : 18
  const liked = memory.viewerResonated

  return (
    <button
      type="button"
      className={`margo-memory-resonate-btn${compact ? ' margo-memory-resonate-btn--compact' : ''}${overlay ? ' margo-memory-resonate-btn--overlay' : ''}${overlay && compact ? ' margo-memory-resonate-btn--overlay-pill' : ''}${liked && overlay ? ' margo-memory-resonate-btn--liked' : ''}`}
      aria-pressed={liked}
      disabled={busy}
      onClick={(e) => void toggle(e)}
    >
      {overlay ? (
        <>
          <span className={`margo-memory-resonate-btn__heart-wrap${liked ? ' margo-memory-resonate-btn__heart-wrap--fill' : ''}`}>
            <MemoryIconHeart size={iconSize} filled={liked} />
          </span>
          {compact && memory.resonateCount > 0 ? (
            <span className="margo-memory-resonate-btn__overlay-count margo-count-nums">
              {formatCount(memory.resonateCount)}
            </span>
          ) : liked && compact ? null : null}
        </>
      ) : (
        <>
          <MemoryIconHeart size={iconSize} filled={liked} />
          {!compact ? (
            <span>
              Resonate
              {memory.resonateCount > 0 ? (
                <>
                  {' '}
                  <span className="margo-count-nums">{formatCount(memory.resonateCount)}</span>
                </>
              ) : (
                ''
              )}
            </span>
          ) : memory.resonateCount > 0 ? (
            <span className="margo-count-nums">{formatCount(memory.resonateCount)}</span>
          ) : null}
        </>
      )}
    </button>
  )
}