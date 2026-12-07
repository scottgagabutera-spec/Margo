'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Post } from '@/hooks/usePosts'
import { FEED_CARD_LYRIC_CLASS } from '@/lib/post-card-lyric-class'
import { resolveMomentLines } from '@/lib/post-lines'
import { SongMeta } from '@/components/song-meta'
import { FEED_TYPE } from '@/lib/fonts'
import { LockIcon } from '@/components/icons'
import { CardOverflowMenu, type CardOverflowItem } from '@/components/card-overflow-menu'
import { margoMenuActionIcon } from '@/lib/margo-menu-action-icons'
import { DeleteMomentDialog } from '@/components/delete-moment-dialog'
import { persistActivePrimaryScroll } from '@/components/primary-tab-shell'
import { navigateToPostThread } from '@/lib/post-thread-nav'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Props = {
  post: Post
  showOwnerMenu: boolean
  onPrivacyChange?: (postId: string, next: 'active' | 'private') => void
  onDeleted?: (postId: string) => void
}

export function ProfileLyricRow({ post, showOwnerMenu, onPrivacyChange, onDeleted }: Props) {
  const router = useRouter()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const lines = resolveMomentLines(post)
  const isPrivate = (post.status ?? 'active') === 'private'

  const openPost = () => {
    persistActivePrimaryScroll()
    navigateToPostThread(router, post.id, post)
  }

  const togglePrivacy = async () => {
    if (busy) return
    setBusy(true)
    const next = isPrivate ? 'active' : 'private'
    try {
      const { error } = await supabase.from('posts').update({ status: next }).eq('id', post.id)
      if (!error) onPrivacyChange?.(post.id, next)
    } finally {
      setBusy(false)
    }
  }

  const menuItems: CardOverflowItem[] = [
    {
      id: 'privacy',
      label: isPrivate ? 'Make public' : 'Make private',
      icon: isPrivate ? margoMenuActionIcon('unlock') : margoMenuActionIcon('lock'),
      onSelect: () => { void togglePrivacy() },
    },
    {
      id: 'delete',
      label: 'Delete',
      tone: 'destructive',
      separatorBefore: true,
      icon: margoMenuActionIcon('delete'),
      onSelect: () => setDeleteOpen(true),
    },
  ]

  return (
    <div className="margo-profile-lyric-row margo-item-action-host" data-testid="profile-lyric-row">
      <div className="margo-profile-lyric-row__top">
        <button
          type="button"
          className="margo-profile-lyric-row__main"
          onClick={openPost}
          aria-label="Open lyric post"
        >
          <p className={FEED_CARD_LYRIC_CLASS} style={{ whiteSpace: 'pre-line', margin: 0 }}>
            {lines.length > 0
              ? lines.map((l) => l.text.trim()).filter(Boolean).join('\n')
              : (post.text || 'Untitled lyric')}
          </p>
          {(post.knowledge?.song || post.knowledge?.artist) ? (
            <div className="margo-profile-lyric-row__meta">
              <SongMeta
                title={post.knowledge?.song}
                artist={post.knowledge?.artist}
                aiGenerated={post.isAiGenerated}
                titleStyle={{ fontSize: `var(${FEED_TYPE.songTitle})`, fontWeight: 600 }}
                artistStyle={{ fontSize: `var(${FEED_TYPE.artist})` }}
              />
              {isPrivate ? (
                <span className="margo-profile-lyric-row__lock" aria-label="Private lyric">
                  <LockIcon size={16} color="var(--text-muted)" />
                </span>
              ) : null}
            </div>
          ) : isPrivate ? (
            <div className="margo-profile-lyric-row__meta">
              <span className="margo-profile-lyric-row__lock" aria-label="Private lyric">
                <LockIcon size={16} color="var(--text-muted)" />
              </span>
            </div>
          ) : null}
        </button>
        {showOwnerMenu ? (
          <div className="margo-profile-lyric-row__menu">
            <CardOverflowMenu items={menuItems} ariaLabel="Lyric options" menuKey={`profile-lyric-${post.id}`} />
          </div>
        ) : null}
      </div>
      {showOwnerMenu ? (
        <>
          <div className="margo-item-action-strip-slot" data-margo-item-action-strip-slot aria-hidden />
          <DeleteMomentDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            postId={post.id}
            onDeleted={() => onDeleted?.(post.id)}
            zIndex={320}
          />
        </>
      ) : null}
    </div>
  )
}