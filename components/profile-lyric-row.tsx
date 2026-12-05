'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Post } from '@/hooks/usePosts'
import { FEED_CARD_LYRIC_CLASS } from '@/lib/post-card-lyric-class'
import { resolveMomentLines } from '@/lib/post-lines'
import { SongMeta } from '@/components/song-meta'
import { FEED_TYPE } from '@/lib/fonts'
import { LockIcon } from '@/components/icons'
import { FeedIconMore } from '@/components/feed-card-icons'
import { MargoMenuSheet } from '@/components/margo-menu-sheet'
import type { MargoMenuSheetRow } from '@/lib/margo-menu-sheet-types'
import { DeleteMomentDialog } from '@/components/delete-moment-dialog'
import { persistActivePrimaryScroll } from '@/components/primary-tab-shell'
import { navigateToPostThread } from '@/lib/post-thread-nav'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

function UnlockIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M7 11V8a5 5 0 0 1 9.9-1M6 11h12v10H6V11z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function TrashIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 6h16M9 6V4h6v2m-1 0v14H10V6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

type Props = {
  post: Post
  showOwnerMenu: boolean
  onPrivacyChange?: (postId: string, next: 'active' | 'private') => void
  onDeleted?: (postId: string) => void
}

export function ProfileLyricRow({ post, showOwnerMenu, onPrivacyChange, onDeleted }: Props) {
  const router = useRouter()
  const menuRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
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
      setMenuOpen(false)
    }
  }

  const menuRows: MargoMenuSheetRow[] = [
    {
      id: 'privacy',
      label: isPrivate ? 'Make public' : 'Make private',
      icon: isPrivate ? <UnlockIcon /> : <LockIcon size={20} color="currentColor" />,
      onSelect: () => { void togglePrivacy() },
    },
    {
      id: 'delete',
      label: 'Delete',
      tone: 'destructive',
      separatorBefore: true,
      icon: <TrashIcon />,
      onSelect: () => {
        setMenuOpen(false)
        setDeleteOpen(true)
      },
    },
  ]

  return (
    <div className="margo-profile-lyric-row" data-testid="profile-lyric-row">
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
        <>
          <button
            ref={menuRef}
            type="button"
            className="margo-profile-lyric-row__menu"
            aria-label="Lyric options"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <FeedIconMore size={20} />
          </button>
          <MargoMenuSheet
            variant="menu"
            presentation="popover"
            open={menuOpen}
            onOpenChange={setMenuOpen}
            rows={menuRows}
            anchorRef={menuRef}
            returnFocusRef={menuRef}
          />
          <DeleteMomentDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            postId={post.id}
            onDeleted={() => onDeleted?.(post.id)}
          />
        </>
      ) : null}
    </div>
  )
}