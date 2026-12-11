'use client'

import type { CSSProperties, ReactNode } from 'react'
import { TYPE, UI_FONT } from '@/lib/fonts'
import {
  YOUTUBE_PUBLISH_PRIVACY_OPTIONS,
  YOUTUBE_PUBLISH_PRIVACY_DEFAULT,
  tikTokPrivacyOptionsForStudio,
  TIKTOK_PUBLISH_PRIVACY_DEFAULT,
  type YouTubePublishPrivacy,
} from '@/lib/promote/promote-publish-privacy'
import type { TikTokPrivacyLevel } from '@/lib/promote/tiktok-privacy'

const font = UI_FONT

const SECTION_MIN_HEIGHT_PX = 136

type Props = {
  showYouTube: boolean
  showTikTok: boolean
  youtubePrivacy: YouTubePublishPrivacy
  tiktokPrivacy: TikTokPrivacyLevel
  onYouTubePrivacy: (value: YouTubePublishPrivacy) => void
  onTikTokPrivacy: (value: TikTokPrivacyLevel) => void
  disabled?: boolean
}

function labelStyle(): CSSProperties {
  return {
    fontFamily: font,
    fontSize: TYPE.label,
    fontWeight: 600,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: 'var(--text-muted)',
    marginBottom: '6px',
  }
}

export function PromotePublishPrivacySection({
  showYouTube,
  showTikTok,
  youtubePrivacy,
  tiktokPrivacy,
  onYouTubePrivacy,
  onTikTokPrivacy,
  disabled = false,
}: Props) {
  if (!showYouTube && !showTikTok) {
    return (
      <div style={{ minHeight: SECTION_MIN_HEIGHT_PX }} aria-hidden />
    )
  }

  const tikTokOptions = tikTokPrivacyOptionsForStudio()

  return (
    <div style={{ minHeight: SECTION_MIN_HEIGHT_PX, marginBottom: '12px' }}>
      <p style={{
        fontFamily: font,
        fontSize: TYPE.song,
        fontWeight: 600,
        color: 'var(--text)',
        marginBottom: '10px',
      }}>
        Privacy
      </p>
      {showYouTube ? (
        <div style={{ marginBottom: showTikTok ? '12px' : 0 }}>
          {showTikTok ? <div style={labelStyle()}>YouTube</div> : null}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {YOUTUBE_PUBLISH_PRIVACY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={disabled}
                onClick={() => onYouTubePrivacy(opt.value)}
                aria-pressed={youtubePrivacy === opt.value}
                style={{
                  fontFamily: font,
                  fontSize: TYPE.label,
                  minHeight: 'var(--margo-touch-min)',
                  padding: '8px 14px',
                  borderRadius: '999px',
                  border: `1px solid ${youtubePrivacy === opt.value ? 'var(--gold-border)' : 'var(--border)'}`,
                  background: youtubePrivacy === opt.value ? 'var(--gold-faint)' : 'var(--surface-2)',
                  color: youtubePrivacy === opt.value ? 'var(--gold)' : 'var(--text-secondary)',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {showTikTok ? (
        <div>
          {showYouTube ? <div style={labelStyle()}>TikTok</div> : null}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {tikTokOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={disabled || tikTokOptions.length === 1}
                onClick={() => onTikTokPrivacy(opt.value)}
                aria-pressed={tiktokPrivacy === opt.value}
                style={{
                  fontFamily: font,
                  fontSize: TYPE.label,
                  minHeight: 'var(--margo-touch-min)',
                  padding: '8px 14px',
                  borderRadius: '999px',
                  border: `1px solid ${tiktokPrivacy === opt.value ? 'var(--gold-border)' : 'var(--border)'}`,
                  background: tiktokPrivacy === opt.value ? 'var(--gold-faint)' : 'var(--surface-2)',
                  color: tiktokPrivacy === opt.value ? 'var(--gold)' : 'var(--text-secondary)',
                  cursor: disabled || tikTokOptions.length === 1 ? 'default' : 'pointer',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export const promotePublishPrivacyDefaults = {
  youtube: YOUTUBE_PUBLISH_PRIVACY_DEFAULT,
  tiktok: TIKTOK_PUBLISH_PRIVACY_DEFAULT,
} as const