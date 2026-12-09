'use client'

import { useCallback, useEffect, useState } from 'react'
import type { MemoryReplyRow } from '@/app/api/memories/[id]/replies/route'
import { formatMemoryCommentsLabel } from '@/lib/memory/replies-page'
import { MemoryRepliesList } from '@/components/memory-replies-list'
import { MemoryReplyComposer } from '@/components/memory-reply-composer'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

type PageJson = {
  replies?: MemoryReplyRow[]
  hasMore?: boolean
  nextCursor?: string | null
}

export function MemoryCommentsBoard({
  memoryId,
  replyTotal,
  onPosted,
}: {
  memoryId: string
  replyTotal: number
  onPosted: () => void
}) {
  const [replies, setReplies] = useState<MemoryReplyRow[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)

  const loadPage = useCallback(async (cursor: string | null, append: boolean) => {
    const qs = new URLSearchParams({ limit: '20' })
    if (cursor) qs.set('cursor', cursor)
    const res = await fetch(`/api/memories/${memoryId}/replies?${qs}`)
    const data = (await res.json().catch(() => ({}))) as PageJson
    const batch = data.replies || []
    setReplies((prev) => (append ? [...prev, ...batch] : batch))
    setHasMore(!!data.hasMore)
    setNextCursor(data.nextCursor ?? null)
  }, [memoryId])

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      await loadPage(null, false)
    } finally {
      setLoading(false)
    }
  }, [loadPage])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const handlePosted = () => {
    onPosted()
    void refresh()
  }

  const loadMore = async () => {
    if (!hasMore || !nextCursor || loadingMore) return
    setLoadingMore(true)
    try {
      await loadPage(nextCursor, true)
    } finally {
      setLoadingMore(false)
    }
  }

  const total = Math.max(replyTotal, replies.length)

  return (
    <section className="margo-memory-comments-board" aria-label="Comments">
      <header className="margo-memory-comments-board__head">
        <span className="margo-memory-comments-board__title margo-count-nums" style={{ fontFamily: font }}>
          {formatMemoryCommentsLabel(total)}
        </span>
      </header>
      <div className="margo-memory-comments-board__list">
        {loading && replies.length === 0 ? (
          <p className="margo-memory-comments-board__empty" style={{ fontFamily: font }}>
            Loading comments…
          </p>
        ) : (
          <MemoryRepliesList replies={replies} />
        )}
        {hasMore ? (
          <button
            type="button"
            className="margo-memory-comments-board__more"
            disabled={loadingMore}
            onClick={() => void loadMore()}
            style={{ fontFamily: font }}
          >
            {loadingMore ? 'Loading…' : 'Load more'}
          </button>
        ) : null}
      </div>
      <div className="margo-memory-comments-board__composer">
        <MemoryReplyComposer memoryId={memoryId} onPosted={handlePosted} embedded />
      </div>
    </section>
  )
}