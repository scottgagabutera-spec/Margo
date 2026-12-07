'use client'

import { DeleteMomentDialog } from '@/components/delete-moment-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  postId: string
  target?: 'moment' | 'lyric-back'
  onDeleted?: (outcome?: 'deleted' | 'shelled') => void
  /** Kept for call-site compatibility; confirm is always centered modal. */
  anchorRef?: React.RefObject<HTMLElement | null>
}

/** Product surfaces always use centered DeleteMomentDialog (no inline path). */
export function MargoDeleteConfirm({
  open,
  onOpenChange,
  postId,
  target = 'moment',
  onDeleted,
}: Props) {
  return (
    <DeleteMomentDialog
      open={open}
      onOpenChange={onOpenChange}
      postId={postId}
      target={target}
      onDeleted={onDeleted}
      zIndex={320}
    />
  )
}