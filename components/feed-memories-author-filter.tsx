'use client'

import { useRouter } from 'next/navigation'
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
        <svg width={12} height={12} viewBox="0 0 24 24" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>
    </div>
  )
}