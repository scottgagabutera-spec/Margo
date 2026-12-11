'use client'

import Link from 'next/link'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { PromotePlatformIconPlate } from '@/components/promote/promote-platform-icon-plate'
import { MargoInlineSpinner } from '@/components/margo-inline-spinner'
import { TYPE, UI_FONT } from '@/lib/fonts'
import {
  PROMOTE_PLATFORM_ORDER,
  getPromotePlatformDef,
} from '@/lib/promote/platforms'
import type { QueueItemPlatformRow } from '@/lib/promote/queue-item-platforms'
import type { MomentShapeId } from '@/lib/moment/types'
import type { PromotePlatform } from '@/lib/promote/types'
import { MargoPromoteCheckbox } from '@/components/promote/margo-promote-control'

const font = UI_FONT

export const PLATFORM_ROW_MIN_HEIGHT_PX = 64
export const PLATFORM_SKELETON_ROWS = PROMOTE_PLATFORM_ORDER.length

function formatPublishedDate(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return null
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

interface PromoteQueuePlatformPickerProps {
  queueId: string
  shapeId: MomentShapeId
  disabled?: boolean
  /** When set, spinners show only on these platforms (e.g. YouTube/TikTok during publish). */
  rowBusyPlatforms?: PromotePlatform[]
  selected: PromotePlatform[]
  onSelectedChange: (platforms: PromotePlatform[]) => void
  onPlatformsLoaded?: (payload: {
    platforms: QueueItemPlatformRow[]
    selectedPlatforms: PromotePlatform[]
  }) => void
  /** When set, only render these platform rows (stable tab frame). */
  platformFilter?: PromotePlatform[]
  /** Load platform data only (no selection rows — connection lives in Settings). */
  hideRows?: boolean
}

export function PromoteQueuePlatformPicker({
  queueId,
  shapeId,
  disabled = false,
  rowBusyPlatforms,
  selected,
  onSelectedChange,
  onPlatformsLoaded,
  platformFilter,
  hideRows = false,
}: PromoteQueuePlatformPickerProps) {
  const [loading, setLoading] = useState(true)
  const [platforms, setPlatforms] = useState<QueueItemPlatformRow[]>([])

  const loadPlatforms = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true)
    try {
      const res = await fetch(
        `/api/promote/queue/${encodeURIComponent(queueId)}/platforms?shapeId=${encodeURIComponent(shapeId)}`,
        { credentials: 'include' },
      )
      if (!res.ok) {
        setPlatforms([])
        onPlatformsLoaded?.({ platforms: [], selectedPlatforms: [] })
        return
      }
      const json = await res.json()
      const rows = (json.platforms || []) as QueueItemPlatformRow[]
      const nextSelected = (json.selectedPlatforms || []) as PromotePlatform[]
      setPlatforms(rows)
      onPlatformsLoaded?.({ platforms: rows, selectedPlatforms: nextSelected })
    } finally {
      if (!options?.silent) setLoading(false)
    }
  }, [queueId, shapeId, onPlatformsLoaded])

  const platformsCountRef = useRef(0)
  platformsCountRef.current = platforms.length

  useEffect(() => {
    void loadPlatforms({ silent: platformsCountRef.current > 0 })
  }, [queueId, shapeId, loadPlatforms])

  const selectedSet = useMemo(() => new Set(selected), [selected])

  const rowsById = useMemo(() => {
    const map = new Map<PromotePlatform, QueueItemPlatformRow>()
    for (const row of platforms) map.set(row.id, row)
    return map
  }, [platforms])

  function togglePlatform(platform: QueueItemPlatformRow) {
    if (platform.state !== 'selectable' && platform.state !== 'already_published') return
    const next = new Set(selectedSet)
    if (next.has(platform.id)) next.delete(platform.id)
    else next.add(platform.id)
    onSelectedChange([...next])
  }

  const visibleOrder = platformFilter?.length
    ? PROMOTE_PLATFORM_ORDER.filter((id) => platformFilter.includes(id))
    : PROMOTE_PLATFORM_ORDER
  const listMinHeight = visibleOrder.length * PLATFORM_ROW_MIN_HEIGHT_PX

  if (hideRows) {
    return (
      <div style={{ display: 'none' }} aria-hidden data-promote-platform-loader="" />
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        minHeight: listMinHeight,
      }}
      aria-busy={loading}
    >
      {visibleOrder.map((platformId) => {
        const def = getPromotePlatformDef(platformId)
        const label = def?.label ?? platformId
        const platform = rowsById.get(platformId)
        const rowLoading = loading && !platform

        if (rowLoading) {
          return (
            <div
              key={platformId}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                height: PLATFORM_ROW_MIN_HEIGHT_PX,
                padding: '0 10px',
                borderRadius: 12,
                border: '1px solid var(--border)',
                background: 'var(--surface-2)',
                boxSizing: 'border-box',
              }}
              aria-label={`Loading ${label}`}
            >
              <PromotePlatformIconPlate platform={platformId} />
              <div className="promote-skeleton" style={{ height: 12, width: '40%' }} />
            </div>
          )
        }

        if (!platform) {
          return (
            <div
              key={platformId}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                height: PLATFORM_ROW_MIN_HEIGHT_PX,
                padding: '0 10px',
                borderRadius: 12,
                border: '1px solid var(--border)',
                background: 'var(--surface-2)',
                opacity: 0.45,
                boxSizing: 'border-box',
              }}
            >
              <PromotePlatformIconPlate platform={platformId} faded />
              <span style={{
                fontFamily: font,
                fontSize: TYPE.body,
                fontWeight: 600,
                color: 'var(--text-muted)',
              }}>
                {label}
              </span>
            </div>
          )
        }

        const isChecked = selectedSet.has(platform.id)
        const isComingSoon = platform.state === 'coming_soon'
        const checkboxDisabled = disabled
          || isComingSoon
          || platform.state === 'wrong_shape'
          || platform.state === 'not_connected'
          || platform.state === 'published'
          || platform.state === 'locked'
        const publishedLabel = formatPublishedDate(platform.publishedAt)

        let statusLine: string | null = null
        if (platform.state === 'wrong_shape') statusLine = platform.shapeHint
        else if (platform.state === 'not_connected') statusLine = 'Connect in Settings'
        else if (platform.state === 'published') statusLine = 'Published from this queue item'
        else if (platform.state === 'locked') statusLine = platform.targetStatus?.replace('_', ' ') ?? 'Unavailable'
        else if (platform.state === 'already_published') {
          statusLine = publishedLabel ? `Posted ${publishedLabel}` : 'Posted before'
        }

        return (
          <div
            key={platform.id}
            style={{
              height: PLATFORM_ROW_MIN_HEIGHT_PX,
              padding: '0 6px',
              borderRadius: '12px',
              border: isChecked ? '1px solid var(--gold-border)' : '1px solid var(--border)',
              background: isChecked ? 'var(--gold-faint)' : 'var(--surface-2)',
              opacity: isComingSoon ? 0.45 : checkboxDisabled && !isChecked ? 0.55 : 1,
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <MargoPromoteCheckbox
              checked={isChecked}
              disabled={checkboxDisabled}
              onChange={() => togglePlatform(platform)}
              label={(
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <PromotePlatformIconPlate platform={platform.id} faded={isComingSoon} />
                  <span style={{ fontWeight: 600, color: isChecked ? 'var(--gold)' : 'var(--text)' }}>
                    {platform.label}
                  </span>
                  {rowBusyPlatforms?.includes(platform.id) ? <MargoInlineSpinner size={14} /> : null}
                  {statusLine ? (
                    <span style={{ display: 'block', width: '100%', fontSize: TYPE.label, color: 'var(--text-muted)', lineHeight: 1.3 }}>
                      {statusLine}
                      {platform.state === 'not_connected' && platform.live && (
                        <>
                          {' · '}
                          <Link href="/settings" style={{ color: 'var(--gold)', textDecoration: 'none' }}>
                            Settings
                          </Link>
                        </>
                      )}
                      {platform.state === 'already_published' && platform.externalPostUrl && (
                        <>
                          {' · '}
                          <a
                            href={platform.externalPostUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'var(--gold)', textDecoration: 'none' }}
                          >
                            View
                          </a>
                        </>
                      )}
                    </span>
                  ) : null}
                </span>
              )}
            />
          </div>
        )
      })}
    </div>
  )
}