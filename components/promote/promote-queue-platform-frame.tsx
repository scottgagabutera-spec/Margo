'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react'
import { PromoteQueuePlatformPicker } from '@/components/promote/promote-queue-platform-picker'
import { PromotePublishPrivacySection } from '@/components/promote/promote-publish-privacy-section'
import { PromoteTikTokPublishSection } from '@/components/promote/promote-tiktok-publish-section'
import { TYPE, UI_FONT } from '@/lib/fonts'
import type { QueueItemPlatformRow } from '@/lib/promote/queue-item-platforms'
import type { TikTokPublishPostDraft } from '@/lib/promote/tiktok-publish-post'
import type { YouTubePublishPrivacy } from '@/lib/promote/promote-publish-privacy'
import type { MomentShapeId } from '@/lib/moment/types'
import type { PromotePlatform, PromoteQueueTargetRow } from '@/lib/promote/types'
import { getPromotePlatformDef } from '@/lib/promote/platforms'
import { PromotePublishingSheet } from '@/components/promote/promote-publishing-sheet'
import type { PromotePublishingSheetState } from '@/lib/promote/promote-publishing-sheet-state'
/** Fixed scroll region height inside the platform frame (not min-height). */
export const PROMOTE_PLATFORM_FRAME_SCROLL_HEIGHT_PX = 320
export const PROMOTE_PLATFORM_FRAME_MIN_HEIGHT_PX = PROMOTE_PLATFORM_FRAME_SCROLL_HEIGHT_PX

type TabId = 'youtube' | 'tiktok' | 'instagram'

type TabStatus = 'ready' | 'needs_attention' | 'publishing' | 'published'

const font = UI_FONT

function statusDot(color: string): CSSProperties {
  return {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: color,
    flexShrink: 0,
  }
}

export function PromoteQueuePlatformFrame({
  queueId,
  shapeId,
  itemTargets,
  disabled,
  rowBusyPlatforms,
  selected,
  onSelectedChange,
  onPlatformsLoaded,
  youtubePrivacy,
  onYouTubePrivacy,
  tiktokDraft,
  onTiktokDraftChange,
  onTiktokValidityChange,
  tiktokNeedsAttention,
  publishDurationSec,
  activeTab,
  onActiveTabChange,
  scrollRef,
  fieldHighlight,
  publishingSheet,
  onPublishingRetry,
}: {
  queueId: string
  shapeId: MomentShapeId
  itemTargets: PromoteQueueTargetRow[]
  disabled?: boolean
  rowBusyPlatforms?: PromotePlatform[]
  selected: PromotePlatform[]
  onSelectedChange: (platforms: PromotePlatform[]) => void
  onPlatformsLoaded?: (payload: {
    platforms: QueueItemPlatformRow[]
    selectedPlatforms: PromotePlatform[]
  }) => void
  youtubePrivacy: YouTubePublishPrivacy
  onYouTubePrivacy: (value: YouTubePublishPrivacy) => void
  tiktokDraft: TikTokPublishPostDraft
  onTiktokDraftChange: (draft: TikTokPublishPostDraft) => void
  onTiktokValidityChange: (ok: boolean) => void
  tiktokNeedsAttention: boolean
  publishDurationSec: number | null
  activeTab: TabId
  onActiveTabChange: (tab: TabId) => void
  scrollRef?: RefObject<HTMLDivElement | null>
  fieldHighlight?: string | null
  publishingSheet?: PromotePublishingSheetState
  onPublishingRetry?: (platform: 'youtube' | 'tiktok') => void
}) {
  const [platformRows, setPlatformRows] = useState<QueueItemPlatformRow[]>([])

  const targetByPlatform = useMemo(() => {
    const map = new Map<PromotePlatform, PromoteQueueTargetRow>()
    for (const t of itemTargets) map.set(t.platform, t)
    return map
  }, [itemTargets])

  const handleLoaded = useCallback((payload: {
    platforms: QueueItemPlatformRow[]
    selectedPlatforms: PromotePlatform[]
  }) => {
    setPlatformRows(payload.platforms)
    onPlatformsLoaded?.(payload)
  }, [onPlatformsLoaded])

  const tabStatus = useCallback((tab: TabId): TabStatus => {
    const target = tab === 'instagram' ? null : targetByPlatform.get(tab)
    if (target?.status === 'published') return 'published'
    if (target?.status === 'failed') return 'needs_attention'
    if (rowBusyPlatforms?.includes(tab)) return 'publishing'
    if (tab === 'tiktok' && selected.includes('tiktok') && tiktokNeedsAttention) {
      return 'needs_attention'
    }
    const row = platformRows.find((p) => p.id === tab)
    if (row?.state === 'not_connected' || row?.state === 'wrong_shape') return 'needs_attention'
    return 'ready'
  }, [platformRows, rowBusyPlatforms, selected, tiktokNeedsAttention, targetByPlatform])

  const tabDot = (status: TabStatus) => {
    if (status === 'published') return statusDot('var(--success, #5cb85c)')
    if (status === 'needs_attention') return statusDot('var(--warning)')
    if (status === 'publishing') return statusDot('var(--gold)')
    return statusDot('var(--text-muted)')
  }

  const tabs: Array<{ id: TabId; label: string; enabled: boolean }> = [
    { id: 'youtube', label: 'YouTube', enabled: true },
    { id: 'tiktok', label: 'TikTok', enabled: true },
    { id: 'instagram', label: 'Instagram', enabled: false },
  ]

  useEffect(() => {
    if (activeTab === 'instagram') onActiveTabChange('youtube')
  }, [activeTab, onActiveTabChange])

  function renderPublishedPanel(platform: PromotePlatform) {
    const target = targetByPlatform.get(platform)
    const label = getPromotePlatformDef(platform)?.label ?? platform
    if (target?.status === 'published' && target.externalPostUrl) {
      return (
        <div style={{ padding: '4px 2px' }}>
          <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--success, #5cb85c)', margin: '0 0 10px' }}>
            Published to {label}
          </p>
          <a
            href={target.externalPostUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontFamily: font, color: 'var(--gold)', fontSize: TYPE.secondary }}
          >
            View on {label}
          </a>
        </div>
      )
    }
    if (target?.status === 'failed') {
      return (
        <div style={{ padding: '4px 2px' }}>
          <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--gold)', margin: '0 0 8px' }}>
            {target.errorMessage || `Publish to ${label} failed`}
          </p>
          <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-muted)', margin: 0 }}>
            Select {label} and tap Publish to try again.
          </p>
        </div>
      )
    }
    return null
  }

  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 14,
        background: 'var(--surface-2)',
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        overflowAnchor: 'none',
      }}
    >
      <PromoteQueuePlatformPicker
        queueId={queueId}
        shapeId={shapeId}
        disabled={disabled}
        rowBusyPlatforms={rowBusyPlatforms}
        selected={selected}
        onSelectedChange={onSelectedChange}
        onPlatformsLoaded={handleLoaded}
        hideRows
      />

      <div
        role="tablist"
        aria-label="Platforms"
        style={{
          display: 'flex',
          gap: 6,
          overflowX: 'auto',
          paddingBottom: 4,
          flexShrink: 0,
        }}
      >
        {tabs.map((tab) => {
          const status = tabStatus(tab.id)
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={!tab.enabled}
              title={!tab.enabled ? 'Coming soon' : undefined}
              onClick={() => { if (tab.enabled) onActiveTabChange(tab.id) }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                flex: '1 1 0',
                minWidth: 88,
                minHeight: 44,
                padding: '8px 6px',
                borderRadius: 10,
                border: `1px solid ${active ? 'var(--gold-border)' : 'var(--border)'}`,
                background: active ? 'var(--gold-faint)' : 'var(--surface)',
                color: active && tab.enabled ? 'var(--gold)' : tab.enabled ? 'var(--text)' : 'var(--text-muted)',
                fontFamily: font,
                fontSize: TYPE.secondary,
                fontWeight: 600,
                opacity: tab.enabled ? 1 : 0.45,
                flexShrink: 0,
                cursor: tab.enabled ? 'pointer' : 'not-allowed',
              }}
            >
              <span aria-hidden style={tabDot(status)} />
              {tab.label}
            </button>
          )
        })}
      </div>

      <div
        ref={scrollRef}
        role="tabpanel"
        style={{
          position: 'relative',
          height: PROMOTE_PLATFORM_FRAME_SCROLL_HEIGHT_PX,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          overflowAnchor: 'none',
          paddingRight: 4,
          flexShrink: 0,
        }}
      >
        <div
          aria-hidden={activeTab !== 'youtube'}
          className={activeTab === 'youtube' ? 'promote-platform-panel-in' : undefined}
          style={{ display: activeTab === 'youtube' ? 'block' : 'none' }}
        >
          {renderPublishedPanel('youtube') || (
            <PromotePublishPrivacySection
              showYouTube
              showTikTok={false}
              youtubePrivacy={youtubePrivacy}
              tiktokPrivacy="SELF_ONLY"
              onYouTubePrivacy={onYouTubePrivacy}
              onTikTokPrivacy={() => {}}
              disabled={disabled}
            />
          )}
        </div>

        <div
          aria-hidden={activeTab !== 'tiktok'}
          className={activeTab === 'tiktok' ? 'promote-platform-panel-in' : undefined}
          style={{ display: activeTab === 'tiktok' ? 'block' : 'none' }}
        >
          {renderPublishedPanel('tiktok') || (
            <PromoteTikTokPublishSection
              active
              disabled={disabled}
              videoDurationSec={publishDurationSec}
              draft={tiktokDraft}
              onDraftChange={onTiktokDraftChange}
              onValidityChange={onTiktokValidityChange}
              highlightTitle={fieldHighlight === 'tiktok-title'}
              highlightMusic={fieldHighlight === 'tiktok-music'}
            />
          )}
        </div>

        <div
          aria-hidden={activeTab !== 'instagram'}
          className={activeTab === 'instagram' ? 'promote-platform-panel-in' : undefined}
          style={{ display: activeTab === 'instagram' ? 'block' : 'none' }}
        >
          <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-muted)', margin: '12px 4px' }}>
            Instagram Reels and Feed are coming soon.
          </p>
        </div>
        <PromotePublishingSheet
          state={publishingSheet ?? {
            open: false,
            videoStatus: 'waiting',
            videoPercent: null,
            youtubeStatus: 'waiting',
            tiktokStatus: 'waiting',
          }}
          onRetry={onPublishingRetry}
        />
      </div>
    </div>
  )
}