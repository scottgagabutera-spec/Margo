'use client'

import { useState } from 'react'
import { CardOverflowMenu, type CardOverflowItem } from '@/components/card-overflow-menu'
import { ReportDialog } from '@/components/report-dialog'
import { useAuthGate } from '@/components/supabase-auth-provider'

export { POST_REPORT_REASONS } from '@/lib/post-report'

export type PostReportMenuProps = {
  postId: string
  isOwner: boolean
  showOwnerDelete?: boolean
  onOwnerDelete?: () => void
  showOwnerEdit?: boolean
  onOwnerEdit?: () => void
  className?: string
  iconSize?: number
  inactive?: boolean
  /** @deprecated Report always uses shared ReportDialog modal. */
  reportPresentation?: 'modal' | 'inline'
  /** Lyric Back owner ⋯ — compact below-trigger menu (Studio-like rows). */
  ownerMenuAnchor?: 'default' | 'lyric-back-thread'
}

function EditRowIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3zM14 6l3 3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function DeleteRowIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 7h16M9 7V5h6v2M8 11v7M12 11v7M16 11v7M6 7l1 13h10l1-13"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ReportRowIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 4v16M4 4h11l3 3v13H4V4z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PostReportMenu({
  postId,
  isOwner,
  showOwnerDelete = false,
  onOwnerDelete,
  showOwnerEdit = false,
  onOwnerEdit,
  className = '',
  inactive = false,
  ownerMenuAnchor = 'default',
}: PostReportMenuProps) {
  const { requireAuth } = useAuthGate()
  const [reportOpen, setReportOpen] = useState(false)

  if (inactive) {
    return (
      <PostReportMenuShell className={className}>
        <button
          type="button"
          className="margo-card-overflow__trigger"
          disabled
          aria-disabled
          aria-label="More actions"
          style={{ opacity: 0.35 }}
        >
          <svg width={20} height={20} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>
      </PostReportMenuShell>
    )
  }

  const items: CardOverflowItem[] = []
  if (!isOwner) {
    items.push({
      id: 'report',
      label: 'Report',
      tone: 'destructive',
      icon: <ReportRowIcon />,
      onSelect: () => {
        if (!requireAuth()) return
        setReportOpen(true)
      },
    })
  }
  if (isOwner && showOwnerEdit && onOwnerEdit) {
    items.push({
      id: 'edit',
      label: 'Edit',
      icon: <EditRowIcon />,
      onSelect: onOwnerEdit,
    })
  }
  if (isOwner && showOwnerDelete && onOwnerDelete) {
    items.push({
      id: 'delete',
      label: 'Delete',
      tone: 'destructive',
      separatorBefore: items.length > 0,
      icon: <DeleteRowIcon />,
      onSelect: onOwnerDelete,
    })
  }

  if (items.length === 0) return null

  return (
    <PostReportMenuShell className={className}>
      <CardOverflowMenu
        items={items}
        ariaLabel="More actions"
        corner
        popoverAnchorStart={ownerMenuAnchor === 'lyric-back-thread'}
        popoverLbOwner={ownerMenuAnchor === 'lyric-back-thread'}
        menuZIndex={ownerMenuAnchor === 'lyric-back-thread' ? 280 : undefined}
      />
      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        target={reportOpen ? { kind: 'post', postId } : null}
      />
    </PostReportMenuShell>
  )
}

function PostReportMenuShell({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={className ? `margo-post-report-menu ${className}` : 'margo-post-report-menu'} data-no-card-nav data-testid="post-report-menu">
      {children}
    </div>
  )
}