'use client'

import { useState } from 'react'
import { MargoDeleteConfirmDialog } from '@/components/margo-delete-confirm-dialog'

type DeletePostTarget = 'moment' | 'lyric-back'

interface DeleteMomentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  postId: string
  target?: DeletePostTarget
  onDeleted?: (outcome?: 'deleted' | 'shelled') => void
  zIndex?: number
}

export function DeleteMomentDialog({
  open,
  onOpenChange,
  postId,
  target = 'moment',
  onDeleted,
  zIndex = 260,
}: DeleteMomentDialogProps) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isLyricBack = target === 'lyric-back'
  const title = isLyricBack ? 'Delete this Lyric Back?' : 'Delete this lyric?'
  const defaultBody = isLyricBack
    ? 'It will be removed from this thread.'
    : 'It will be removed from your profile and the feed.'
  const body = error ?? defaultBody

  const handleDelete = async () => {
    setDeleting(true)
    setError(null)
    try {
      if (isLyricBack) {
        const res = await fetch('/api/posts/lyric-back', {
          method: 'DELETE',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postId }),
        })
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string
          outcome?: 'deleted' | 'shelled'
        }
        if (!res.ok) {
          throw new Error(typeof payload.error === 'string' ? payload.error : 'Something went wrong.')
        }
        setDeleting(false)
        onOpenChange(false)
        onDeleted?.(payload.outcome === 'shelled' ? 'shelled' : 'deleted')
        return
      }
      const res = await fetch('/api/posts/moment', {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId }),
      })
      if (!res.ok) {
        const bodyJson = await res.json().catch(() => ({}))
        throw new Error(bodyJson.error || 'Something went wrong.')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
      setDeleting(false)
      return
    }
    setDeleting(false)
    onOpenChange(false)
    onDeleted?.()
  }

  return (
    <MargoDeleteConfirmDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setError(null)
        onOpenChange(o)
      }}
      title={title}
      message={body}
      primaryBusy={deleting}
      onPrimary={() => {
        void handleDelete()
      }}
      zIndex={zIndex}
    />
  )
}