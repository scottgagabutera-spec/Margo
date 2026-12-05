'use client'

import type { ReactNode } from 'react'
import type { MomentShapeId } from '@/lib/moment/types'

/** Fixed promote-queue preview shell — height never changes when toggling Square / Story. */
export const PROMOTE_QUEUE_PREVIEW_WIDTH_PX = 280
export const PROMOTE_QUEUE_PREVIEW_HEIGHT_PX = 498

export function PromoteQueuePreviewFrame({
  shapeId,
  children,
}: {
  shapeId: MomentShapeId
  children: ReactNode
}) {
  return (
    <div
      style={{
        width: PROMOTE_QUEUE_PREVIEW_WIDTH_PX,
        height: PROMOTE_QUEUE_PREVIEW_HEIGHT_PX,
        margin: '0 auto',
        border: '1px solid var(--border-hi)',
        borderRadius: 18,
        overflow: 'hidden',
        boxSizing: 'border-box',
        background: 'var(--bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      aria-label={shapeId === 'vertical' ? 'Story preview, 9:16' : 'Square preview, 1:1'}
    >
      <div
        style={{
          width: shapeId === 'vertical' ? '100%' : '100%',
          height: shapeId === 'vertical' ? '100%' : PROMOTE_QUEUE_PREVIEW_WIDTH_PX,
          maxHeight: '100%',
          maxWidth: '100%',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: shapeId === 'vertical' ? '100%' : PROMOTE_QUEUE_PREVIEW_WIDTH_PX,
            height: shapeId === 'vertical' ? '100%' : PROMOTE_QUEUE_PREVIEW_WIDTH_PX,
            transform: shapeId === 'vertical' ? undefined : 'none',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}