'use client'

import { useRouter } from 'next/navigation'
import { PlusIcon } from '@/components/icons'
import { MargoAvatar } from '@/components/margo-avatar'
import { openFeedCreate } from '@/lib/feed-mix-nav'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function FeedMemoriesCreateBar({
  signedIn,
  avatarUrl,
  displayName,
  username,
  compact = false,
}: {
  signedIn: boolean
  avatarUrl: string | null
  displayName: string | null
  username: string | null
  compact?: boolean
}) {
  const router = useRouter()
  const { requireAuth } = useAuthGate()

  if (!signedIn) return null

  const avatarLabel = (displayName || username || '').trim()
  if (!avatarLabel) return null

  const start = () => {
    if (!requireAuth()) return
    openFeedCreate(router, 'memory')
  }

  return (
    <div className={`margo-feed-memories-create${compact ? ' margo-feed-memories-create--compact' : ''}`}>
      <button type="button" className="margo-feed-memories-create__main" onClick={start}>
        <MargoAvatar size="sm" imageUrl={avatarUrl} displayName={displayName} username={username} />
        <span className="margo-feed-memories-create__placeholder" style={{ fontFamily: font }}>
          Create a memory
        </span>
      </button>
      <button type="button" className="margo-feed-memories-create__plus" aria-label="Create a memory" onClick={start}>
        <PlusIcon size={20} color="var(--bg)" />
      </button>
    </div>
  )
}