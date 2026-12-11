'use client'

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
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

export const PROMOTE_PLATFORM_FRAME_MIN_HEIGHT_PX = 320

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
  validationMessage,
  fieldHighlight,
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
  validationMessage?: string | null
  fieldHighlight?: string | null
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
    if (status === 'needs_attention') return statusDot('var(--gold)')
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
        minHeight: PROMOTE_PLATFORM_FRAME_MIN_HEIGHT_PX,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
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
              onClick={() => { if (tab.enabled) onActiveTabChange(tab.id) }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                minHeight: 44,
                padding: '8px 14px',
                borderRadius: 999,
                border: `1px solid ${active ? 'var(--gold-border)' : 'var(--border)'}`,
                background: active ? 'var(--gold-faint)' : 'transparent',
                color: tab.enabled ? 'var(--text)' : 'var(--text-muted)',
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
              {!tab.enabled ? (
                <span style={{ fontSize: TYPE.label, fontWeight: 500, color: 'var(--text-muted)' }}>Coming soon</span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        style={{
          flex: 1,
          overflowY: 'auto',
          maxHeight: 360,
          paddingRight: 4,
        }}
      >
        {activeTab !== 'instagram' ? (
          <PromoteQueuePlatformPicker
            queueId={queueId}
            shapeId={shapeId}
            disabled={disabled}
            rowBusyPlatforms={rowBusyPlatforms}
            selected={selected}
            onSelectedChange={onSelectedChange}
            onPlatformsLoaded={handleLoaded}
            platformFilter={[activeTab]}
          />
        ) : null}

        {activeTab === 'youtube' ? (
          renderPublishedPanel('youtube') || (
            <PromotePublishPrivacySection
              showYouTube
              showTikTok={false}
              youtubePrivacy={youtubePrivacy}
              tiktokPrivacy="SELF_ONLY"
              onYouTubePrivacy={onYouTubePrivacy}
              onTikTokPrivacy={() => {}}
              disabled={disabled}
            />
          )
        ) : null}

        {activeTab === 'tiktok' ? (
          renderPublishedPanel('tiktok') || (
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
          )
        ) : null}

        {activeTab === 'instagram' ? (
          <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-muted)', margin: '12px 4px' }}>
            Instagram Reels and Feed are coming soon.
          </p>
        ) : null}
      </div>

      {validationMessage ? (
        <p style={{
          fontFamily: font,
          fontSize: TYPE.secondary,
          color: 'var(--gold)',
          margin: 0,
          lineHeight: 1.4,
        }}>
          {validationMessage}
        </p>
      ) : null}
    </div>
  )
}