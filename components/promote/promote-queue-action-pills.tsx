'use client'

import type { CSSProperties } from 'react'
import { MargoInlineSpinner } from '@/components/margo-inline-spinner'
import { TYPE, UI_FONT } from '@/lib/fonts'
import type { PromoteApproveSlot, PromotePublishSlot } from '@/lib/promote/promote-queue-action-pills'

const font = UI_FONT
export const PROMOTE_ACTION_PILL_HEIGHT_PX = 52

function pillBase(): CSSProperties {
  return {
    flex: 1,
    height: PROMOTE_ACTION_PILL_HEIGHT_PX,
    minHeight: PROMOTE_ACTION_PILL_HEIGHT_PX,
    borderRadius: 999,
    fontFamily: font,
    fontSize: TYPE.label,
    fontWeight: 600,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '0 12px',
    cursor: 'pointer',
  }
}

function ApprovePill({
  slot,
  disabled,
  onPress,
}: {
  slot: PromoteApproveSlot
  disabled: boolean
  onPress: () => void
}) {
  const approved = slot === 'approved'
  const approving = slot === 'approving'
  return (
    <button
      type="button"
      disabled={disabled || approved || approving}
      onClick={onPress}
      style={{
        ...pillBase(),
        border: approved
          ? '1px solid var(--success, #5cb85c)'
          : '1px solid var(--gold-border)',
        background: approved ? 'rgba(92, 184, 92, 0.12)' : 'var(--gold-faint)',
        color: approved ? 'var(--success, #5cb85c)' : 'var(--gold)',
        opacity: disabled && !approved && !approving ? 0.55 : 1,
      }}
    >
      {approving ? <MargoInlineSpinner size={16} /> : null}
      {approved ? <span aria-hidden style={{ fontSize: 14 }}>✓</span> : null}
      <span>{approving ? 'Approving' : approved ? 'Approved' : '1 Approve'}</span>
    </button>
  )
}

function PublishPill({
  slot,
  disabled,
  onPress,
}: {
  slot: PromotePublishSlot
  disabled: boolean
  onPress: () => void
}) {
  const published = slot === 'published'
  const publishing = slot === 'publishing'
  const retry = slot === 'retry'
  const inactive = slot === 'disabled'
  return (
    <button
      type="button"
      disabled={disabled || inactive || publishing || published}
      onClick={onPress}
      style={{
        ...pillBase(),
        border: published
          ? '1px solid var(--success, #5cb85c)'
          : retry
            ? '1px solid var(--error, #e85d6c)'
            : inactive
              ? '1px solid var(--border)'
              : '1px solid var(--gold-border)',
        background: published
          ? 'rgba(92, 184, 92, 0.12)'
          : retry
            ? 'rgba(232, 93, 108, 0.12)'
            : inactive
              ? 'transparent'
              : 'var(--gold-faint)',
        color: published
          ? 'var(--success, #5cb85c)'
          : retry
            ? 'var(--error, #e85d6c)'
            : inactive
              ? 'var(--text-muted)'
              : 'var(--gold)',
        cursor: inactive || publishing || published ? 'default' : 'pointer',
      }}
    >
      {publishing ? <MargoInlineSpinner size={16} /> : null}
      {published ? <span aria-hidden style={{ fontSize: 14 }}>✓</span> : null}
      <span>
        {publishing
          ? 'Publishing'
          : published
            ? 'Published'
            : retry
              ? 'Retry'
              : '2 Publish'}
      </span>
    </button>
  )
}

export function PromoteQueueActionPills({
  approveSlot,
  publishSlot,
  onApprove,
  onPublish,
  approveDisabled,
  publishDisabled,
}: {
  approveSlot: PromoteApproveSlot
  publishSlot: PromotePublishSlot
  onApprove: () => void
  onPublish: () => void
  approveDisabled: boolean
  publishDisabled: boolean
}) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 10,
        alignItems: 'center',
        height: PROMOTE_ACTION_PILL_HEIGHT_PX,
        minHeight: PROMOTE_ACTION_PILL_HEIGHT_PX,
        flexShrink: 0,
      }}
    >
      <ApprovePill slot={approveSlot} disabled={approveDisabled} onPress={onApprove} />
      <PublishPill
        slot={publishSlot}
        disabled={publishDisabled}
        onPress={onPublish}
      />
    </div>
  )
}