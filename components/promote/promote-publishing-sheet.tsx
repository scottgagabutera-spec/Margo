'use client'

import type { CSSProperties } from 'react'
import { TYPE, UI_FONT } from '@/lib/fonts'
import type { PromotePublishingSheetState, PromotePublishingStepStatus } from '@/lib/promote/promote-publishing-sheet-state'

const font = UI_FONT

function statusLabel(status: PromotePublishingStepStatus): string {
  if (status === 'uploading') return 'Uploading'
  if (status === 'done') return 'Done'
  if (status === 'failed') return 'Failed'
  return 'Waiting'
}

function statusColor(status: PromotePublishingStepStatus): string {
  if (status === 'done') return 'var(--success, #5cb85c)'
  if (status === 'failed') return 'var(--error, #e85d6c)'
  if (status === 'uploading') return 'var(--gold)'
  return 'var(--text-muted)'
}

function rowStyle(): CSSProperties {
  return {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    fontFamily: font,
    fontSize: TYPE.secondary,
    padding: '6px 0',
  }
}

export function PromotePublishingSheet({
  state,
  onRetry,
}: {
  state: PromotePublishingSheetState
  onRetry?: (platform: 'youtube' | 'tiktok') => void
}) {
  if (!state.open) return null

  const overall =
    state.videoPercent != null
      ? state.videoPercent
      : state.videoStatus === 'done'
        ? 100
        : null

  return (
    <div
      role="dialog"
      aria-label="Publishing progress"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 8,
        borderRadius: 10,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        background: 'rgba(7, 6, 10, 0.55)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }}
    >
      <div style={{
        width: '100%',
        maxWidth: 300,
        padding: '14px 16px',
        borderRadius: 12,
        border: '1px solid var(--gold-border)',
        background: 'rgba(12, 11, 16, 0.94)',
        boxShadow: '0 10px 28px rgba(0,0,0,0.4)',
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
        }}>
          <span style={{ fontFamily: font, fontSize: TYPE.body, fontWeight: 600, color: 'var(--text)' }}>
            Publishing
          </span>
          {overall != null ? (
            <span style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--gold)', fontWeight: 600 }}>
              {Math.round(overall)}%
            </span>
          ) : null}
        </div>
        {overall != null ? (
          <div style={{
            height: 4,
            borderRadius: 999,
            background: 'var(--border)',
            marginBottom: 12,
            overflow: 'hidden',
          }}>
            <div style={{
              height: '100%',
              width: `${overall}%`,
              background: 'var(--gold)',
              borderRadius: 999,
            }} />
          </div>
        ) : null}
        <div style={rowStyle()}>
          <span style={{ color: 'var(--text-secondary)' }}>Video</span>
          <span style={{ color: statusColor(state.videoStatus) }}>
            {state.videoStatus === 'uploading' && state.videoPercent != null
              ? `${Math.round(state.videoPercent)}%`
              : statusLabel(state.videoStatus)}
          </span>
        </div>
        <div style={rowStyle()}>
          <span style={{ color: 'var(--text-secondary)' }}>YouTube</span>
          <span style={{ color: statusColor(state.youtubeStatus) }}>
            {state.youtubeStatus === 'failed' && onRetry ? (
              <button
                type="button"
                onClick={() => onRetry('youtube')}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--gold)',
                  fontFamily: font,
                  fontSize: TYPE.secondary,
                  fontWeight: 600,
                  minHeight: 44,
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                Retry
              </button>
            ) : statusLabel(state.youtubeStatus)}
          </span>
        </div>
        <div style={rowStyle()}>
          <span style={{ color: 'var(--text-secondary)' }}>TikTok</span>
          <span style={{ color: statusColor(state.tiktokStatus) }}>
            {state.tiktokStatus === 'failed' && onRetry ? (
              <button
                type="button"
                onClick={() => onRetry('tiktok')}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--gold)',
                  fontFamily: font,
                  fontSize: TYPE.secondary,
                  fontWeight: 600,
                  minHeight: 44,
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                Retry
              </button>
            ) : statusLabel(state.tiktokStatus)}
          </span>
        </div>
      </div>
    </div>
  )
}