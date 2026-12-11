'use client'

import type { CSSProperties, ReactNode } from 'react'
import { TYPE, UI_FONT } from '@/lib/fonts'
import { PromotePlatformIconPlate } from '@/components/promote/promote-platform-icon-plate'
import { PromoteOAuthConnectButton } from '@/components/promote/promote-oauth-connect-button'
import type { PromotePlatform, SocialConnectionPublic } from '@/lib/promote/types'
import type { PromotePlatformDef } from '@/lib/promote/platforms'

export const PROMOTE_SETTINGS_ACCOUNT_ROW_HEIGHT_PX = 64

const font = UI_FONT

export function PromoteSettingsAccountRow({
  platform,
  connection,
  rowLoading,
  connectedHighlight,
  saving,
  onNavigateError,
  onDisconnect,
}: {
  platform: PromotePlatformDef
  connection?: SocialConnectionPublic
  rowLoading?: boolean
  /** Brief green "Connected" on the row after OAuth return. */
  connectedHighlight?: boolean
  saving?: boolean
  onNavigateError?: (message: string) => void
  onDisconnect?: () => void
}) {
  const comingSoon = !platform.live
  const connected = connection?.status === 'connected'
  const expired = connection?.status === 'expired'

  let subtitle: string
  if (comingSoon) subtitle = 'Coming soon'
  else if (connected) {
    const handle = connection?.externalUsername?.trim()
    subtitle = handle ? `Connected as ${handle}` : 'Connected'
  } else if (expired) subtitle = 'Session expired. Reconnect to publish again.'
  else if (platform.id === 'tiktok') subtitle = 'Posts go to your TikTok as private.'
  else if (platform.id === 'youtube') subtitle = 'Connect your YouTube channel for Shorts.'
  else subtitle = `Connect ${platform.label} to include it when you promote.`

  const rowStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: PROMOTE_SETTINGS_ACCOUNT_ROW_HEIGHT_PX,
    padding: '0 10px',
    border: '1px solid var(--border)',
    borderRadius: 12,
    marginBottom: 8,
    background: 'var(--surface-2)',
    opacity: comingSoon ? 0.45 : 1,
    boxSizing: 'border-box',
  }

  if (rowLoading) {
    return (
      <div style={rowStyle} aria-busy aria-label={`Loading ${platform.label}`}>
        <PromotePlatformIconPlate platform={platform.id} faded />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="promote-skeleton" style={{ height: 12, width: '38%', marginBottom: 8 }} />
          <div className="promote-skeleton" style={{ height: 10, width: '62%' }} />
        </div>
        <div className="promote-skeleton" style={{ width: 56, height: 12, flexShrink: 0 }} />
      </div>
    )
  }

  let action: ReactNode = null
  if (!comingSoon && platform.oauthPath) {
    if (connectedHighlight) {
      action = (
        <span style={{
          marginLeft: 'auto',
          fontSize: TYPE.secondary,
          color: 'var(--success, #4cc38a)',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}>
          Connected
        </span>
      )
    } else if (connected) {
      action = (
        <span style={{
          marginLeft: 'auto',
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 4,
        }}
        >
          <PromoteOAuthConnectButton
            platform={platform.id}
            oauthPath={platform.oauthPath}
            label="Reconnect"
            variant="textLink"
            disabled={saving}
            onNavigateError={onNavigateError}
          />
          {onDisconnect ? (
            <button
              type="button"
              onClick={onDisconnect}
              disabled={saving}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontFamily: font,
                fontSize: TYPE.label,
                cursor: saving ? 'default' : 'pointer',
                padding: 0,
              }}
            >
              Disconnect
            </button>
          ) : null}
        </span>
      )
    } else {
      action = (
        <span style={{ marginLeft: 'auto', flexShrink: 0 }}>
          <PromoteOAuthConnectButton
            platform={platform.id}
            oauthPath={platform.oauthPath}
            label="Connect"
            variant="textLink"
            disabled={saving}
            onNavigateError={onNavigateError}
          />
        </span>
      )
    }
  }

  return (
    <div style={rowStyle}>
      <PromotePlatformIconPlate platform={platform.id} faded={comingSoon} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: font, fontSize: TYPE.body, color: 'var(--text)' }}>
          {platform.label}
        </div>
        <div style={{
          fontFamily: font,
          fontSize: TYPE.secondary,
          color: 'var(--text-muted)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}>
          {subtitle}
        </div>
      </div>
      {action}
    </div>
  )
}