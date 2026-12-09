'use client'

import { useRouter } from 'next/navigation'
import { MemoryIconX } from '@/components/memory-ui-icons'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function FeedMemoriesAuthorFilter({ username }: { username: string }) {
  const router = useRouter()
  const clear = () => {
    const next = new URLSearchParams(window.location.search)
    next.delete('by')
    next.set('tab', 'memories')
    const q = next.toString()
    router.replace(q ? `/feed?${q}` : '/feed?tab=memories')
  }

  return (
    <div className="margo-feed-memories-author-filter" style={{ fontFamily: font }}>
      <span className="margo-feed-memories-author-filter__text">Memories by @{username}</span>
      <button type="button" className="margo-feed-memories-author-filter__clear" aria-label="Clear author filter" onClick={clear}>
        <MemoryIconX size={12} />
      </button>
    </div>
  )
}