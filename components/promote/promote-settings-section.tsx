'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TYPE, UI_FONT } from '@/lib/fonts'
import {
  getPromotePlatformDef,
  isPromotePlatformLive,
  PROMOTE_PLATFORM_DEFS,
  PROMOTE_PLATFORM_ORDER,
} from '@/lib/promote/platforms'
import {
  buildPathAfterPromoteOAuthHandled,
  readPromoteOAuthReturnParam,
} from '@/lib/promote/oauth-return-redirect'
import { scrollToAutoPromoteSettings } from '@/lib/promote/settings-anchor'
import {
  readPromoteConnectionsSessionCache,
  writePromoteConnectionsSessionCache,
} from '@/lib/promote/promote-connections-session-cache'
import { PromoteSettingsAccountRow } from '@/components/promote/promote-settings-account-row'
import type { PromotePlatform, PromotePublishMode, SocialConnectionPublic } from '@/lib/promote/types'

const font = UI_FONT

interface PromoteSettingsSectionProps {
  /** Active verified artist only — parent gates on is_artist + artist_status active */
}

type FacebookPageOption = { id: string; name: string }

function PublishModeOption({
  checked,
  label,
  disabled,
  onSelect,
}: {
  checked: boolean
  label: string
  disabled?: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        minHeight: 44,
        width: '100%',
        background: 'none',
        border: 'none',
        padding: 0,
        fontFamily: font,
        fontSize: TYPE.secondary,
        color: 'var(--text-secondary)',
        cursor: disabled ? 'default' : 'pointer',
        textAlign: 'left',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <span
        aria-hidden
        style={{
          width: 16,
          height: 16,
          borderRadius: '50%',
          border: checked ? '5px solid var(--gold)' : '1px solid var(--border)',
          boxSizing: 'border-box',
          flexShrink: 0,
        }}
      />
      {label}
    </button>
  )
}

export function PromoteSettingsSection(_props: PromoteSettingsSectionProps) {
  const cachedOnMount = readPromoteConnectionsSessionCache()
  const [connections, setConnections] = useState<SocialConnectionPublic[]>(
    () => cachedOnMount?.connections ?? [],
  )
  const [publishMode, setPublishMode] = useState<PromotePublishMode>(
    () => cachedOnMount?.publishMode ?? 'review',
  )
  const [connectionsReady, setConnectionsReady] = useState(() => cachedOnMount != null)
  const [rowLoadingPlatform, setRowLoadingPlatform] = useState<PromotePlatform | null>(null)
  const lastFetchAtRef = useRef(cachedOnMount ? Date.now() : 0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [facebookPages, setFacebookPages] = useState<FacebookPageOption[]>([])
  const [selectedFacebookPageId, setSelectedFacebookPageId] = useState<string>('')
  const [showFacebookPagePicker, setShowFacebookPagePicker] = useState(false)
  const [facebookPagesLoading, setFacebookPagesLoading] = useState(false)
  const [platformHighlight, setPlatformHighlight] = useState<PromotePlatform | null>(null)

  const load = useCallback(async (options?: {
    silent?: boolean
    loadingPlatform?: PromotePlatform | null
  }) => {
    const silent = options?.silent ?? (readPromoteConnectionsSessionCache() != null)
    if (options?.loadingPlatform) setRowLoadingPlatform(options.loadingPlatform)
    try {
      const [connRes, settingsRes] = await Promise.all([
        fetch('/api/promote/connections', { credentials: 'include' }),
        fetch('/api/promote/settings', { credentials: 'include' }),
      ])
      let nextConnections: SocialConnectionPublic[] = []
      let nextMode: PromotePublishMode = 'review'
      if (connRes.ok) {
        const json = await connRes.json()
        nextConnections = json.connections || []
        setConnections(nextConnections)
      }
      if (settingsRes.ok) {
        const json = await settingsRes.json()
        nextMode = json.settings?.publishMode === 'auto' ? 'auto' : 'review'
        setPublishMode(nextMode)
      }
      writePromoteConnectionsSessionCache(nextConnections, nextMode)
      lastFetchAtRef.current = Date.now()
    } finally {
      setConnectionsReady(true)
      setRowLoadingPlatform(null)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!platformHighlight) return
    const t = window.setTimeout(() => setPlatformHighlight(null), 6000)
    return () => window.clearTimeout(t)
  }, [platformHighlight])

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.location.hash.includes('margo-auto-promote')) {
      requestAnimationFrame(() => scrollToAutoPromoteSettings('instant'))
    }
  }, [])

  useEffect(() => {
    void (async () => {
      if (typeof window === 'undefined') return
      const promote = readPromoteOAuthReturnParam(
        window.location.search,
        window.location.hash,
      )
      let oauthLoading: PromotePlatform | null = null

      if (promote === 'youtube_connected') {
        setPlatformHighlight('youtube')
        oauthLoading = 'youtube'
      }
      if (promote === 'youtube_error') setMessage('YouTube connection failed. Try again.')
      if (promote === 'youtube_denied') setMessage('YouTube connection was cancelled.')
      if (promote === 'youtube_invalid') {
        setMessage('YouTube link expired. Tap Connect YouTube again in the same browser.')
      }
      if (promote === 'facebook_connected') {
        setPlatformHighlight('facebook')
        oauthLoading = 'facebook'
      }
      if (promote === 'facebook_error') setMessage('Facebook connection failed. Try again.')
      if (promote === 'facebook_denied') setMessage('Facebook connection was cancelled.')
      if (promote === 'facebook_invalid') setMessage('Facebook connection expired. Try again.')
      if (promote === 'facebook_no_pages') setMessage('No Facebook Pages found. You must admin a Page to connect.')
      if (promote === 'facebook_pick_page') setShowFacebookPagePicker(true)
      if (promote === 'tiktok_connected') {
        setPlatformHighlight('tiktok')
        oauthLoading = 'tiktok'
      }
      if (promote === 'tiktok_error') {
        setMessage('TikTok could not connect. Try again, or contact support.')
      }
      if (promote === 'tiktok_denied') setMessage('TikTok connection was cancelled.')
      if (promote === 'tiktok_invalid') {
        setMessage('TikTok link expired. Tap Connect TikTok again (stay in the same browser if you can).')
      }
      if (promote === 'server_error') {
        setMessage('Connection could not finish. Server configuration may be missing. Try again or contact support.')
      }
      if (promote === 'denied') setMessage('Auto-Promote is available to active verified artists only.')

      if (promote) {
        window.history.replaceState(
          null,
          '',
          buildPathAfterPromoteOAuthHandled(
            window.location.pathname,
            window.location.search,
            window.location.hash,
          ),
        )
      }

      if (promote) {
        await load({ silent: true, loadingPlatform: oauthLoading })
        requestAnimationFrame(() => scrollToAutoPromoteSettings('smooth'))
      }
    })()
  }, [load])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastFetchAtRef.current < 2 * 60 * 1000) return
      void load({ silent: true })
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [load])

  useEffect(() => {
    if (!showFacebookPagePicker) return
    let cancelled = false
    setFacebookPagesLoading(true)
    void (async () => {
      try {
        const res = await fetch('/api/promote/oauth/facebook/pages', { credentials: 'include' })
        if (cancelled) return
        if (!res.ok) {
          setMessage('Could not load your Facebook Pages. Try connecting again.')
          setShowFacebookPagePicker(false)
          return
        }
        const json = await res.json()
        const pages = (json.pages || []) as FacebookPageOption[]
        if (pages.length === 0) {
          setMessage('Page selection expired. Connect Facebook again.')
          setShowFacebookPagePicker(false)
          return
        }
        setFacebookPages(pages)
        setSelectedFacebookPageId(pages[0]?.id ?? '')
      } finally {
        if (!cancelled) setFacebookPagesLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [showFacebookPagePicker])

  async function confirmFacebookPage() {
    if (!selectedFacebookPageId) return
    setSaving(true)
    setMessage(null)
    const res = await fetch('/api/promote/oauth/facebook/pages', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageId: selectedFacebookPageId }),
    })
    setSaving(false)
    if (!res.ok) {
      const json = await res.json().catch(() => ({}))
      setMessage(json.error || 'Could not connect that Facebook Page.')
      return
    }
    setShowFacebookPagePicker(false)
    setFacebookPages([])
    setPlatformHighlight('facebook')
    void load({ silent: true, loadingPlatform: 'facebook' })
  }

  async function savePublishMode(next: PromotePublishMode) {
    setSaving(true)
    setMessage(null)
    const prev = publishMode
    setPublishMode(next)
    const res = await fetch('/api/promote/settings', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publishMode: next }),
    })
    setSaving(false)
    if (!res.ok) {
      setPublishMode(prev)
      setMessage('Could not save publishing preference.')
    }
  }

  async function disconnectPlatform(platform: PromotePlatform) {
    setSaving(true)
    setMessage(null)
    const res = await fetch('/api/promote/connections', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform }),
    })
    setSaving(false)
    if (res.ok) {
      setPlatformHighlight(null)
      setMessage(`${platform === 'tiktok' ? 'TikTok' : platform} disconnected in Margo. Revoke the app in TikTok too if you want the consent screen again.`)
      void load({ silent: true })
      scrollToAutoPromoteSettings('smooth')
    } else {
      const json = await res.json().catch(() => ({}))
      setMessage(typeof json.error === 'string' ? json.error : 'Could not disconnect. Try again.')
      scrollToAutoPromoteSettings('smooth')
    }
  }

  const legacyConnected = connections.filter(
    (c) => c.status === 'connected' && !isPromotePlatformLive(c.platform),
  )

  return (
    <div>
      {message ? (
        <p style={{
          fontFamily: font,
          fontSize: TYPE.secondary,
          color: 'var(--gold)',
          margin: '0 0 12px',
          lineHeight: 1.45,
        }}>
          {message}
        </p>
      ) : null}

      {showFacebookPagePicker && facebookPagesLoading ? (
        <div style={{
          height: 120,
          borderRadius: 12,
          border: '1px solid var(--border)',
          background: 'var(--surface-2)',
          marginBottom: 12,
          padding: 14,
        }}
        >
          <div className="promote-skeleton" style={{ height: 14, width: '55%', marginBottom: 10 }} />
          <div className="promote-skeleton" style={{ height: 12, width: '80%' }} />
        </div>
      ) : null}

      {showFacebookPagePicker && !facebookPagesLoading && facebookPages.length > 0 ? (
        <div style={{
          marginBottom: '12px',
          padding: '16px',
          borderRadius: '12px',
          border: '1px solid var(--gold-border)',
          background: 'var(--gold-faint)',
        }}>
          <p style={{ fontFamily: font, fontSize: TYPE.body, fontWeight: 600, color: 'var(--text)', marginBottom: '8px' }}>
            Choose a Facebook Page
          </p>
          <p style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-secondary)', marginBottom: '12px', lineHeight: 1.45 }}>
            Margo publishes to Pages only. Pick which Page to use for Auto-Promote.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
            {facebookPages.map((page) => (
              <label key={page.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="facebook_page"
                  checked={selectedFacebookPageId === page.id}
                  onChange={() => setSelectedFacebookPageId(page.id)}
                />
                <span style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text)' }}>{page.name}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void confirmFacebookPage()}
            disabled={saving || !selectedFacebookPageId}
            style={{
              padding: '10px 18px',
              borderRadius: '999px',
              border: '1px solid var(--gold-border)',
              background: 'transparent',
              color: 'var(--gold)',
              fontFamily: font,
              fontSize: TYPE.label,
              letterSpacing: '0.5px',
              textTransform: 'uppercase',
              cursor: saving ? 'wait' : 'pointer',
            }}
          >
            Connect Page
          </button>
        </div>
      ) : null}

      <p style={{
        fontFamily: font,
        fontSize: TYPE.body,
        fontWeight: 600,
        color: 'var(--text)',
        margin: '0 0 10px',
      }}>
        Connected accounts
      </p>

      <div style={{ marginBottom: 16 }}>
        {PROMOTE_PLATFORM_ORDER.map((platformId) => {
          const platform = getPromotePlatformDef(platformId)
          if (!platform) return null
          const connection = connections.find((c) => c.platform === platformId)
          const showSkeleton = !connectionsReady || rowLoadingPlatform === platformId
          return (
            <PromoteSettingsAccountRow
              key={platformId}
              platform={platform}
              connection={connection}
              rowLoading={showSkeleton}
              connectedHighlight={platformHighlight === platformId}
              saving={saving}
              onNavigateError={setMessage}
              onDisconnect={connection?.status === 'connected' && platform.live
                ? () => void disconnectPlatform(platformId)
                : undefined}
            />
          )
        })}
      </div>

      {legacyConnected.length > 0 ? (
        <div style={{ marginBottom: 16 }}>
          <p style={{
            fontFamily: font,
            fontSize: TYPE.secondary,
            color: 'var(--text-muted)',
            margin: '0 0 8px',
            lineHeight: 1.45,
          }}>
            Older connections (not used for new auto-promote until those platforms launch):
          </p>
          {legacyConnected.map((connection) => {
            const def = PROMOTE_PLATFORM_DEFS.find((p) => p.id === connection.platform)
            return (
              <div
                key={connection.platform}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 8,
                  fontFamily: font,
                  fontSize: TYPE.secondary,
                  color: 'var(--text-secondary)',
                }}
              >
                <span>{def?.label ?? connection.platform}</span>
                <span style={{ color: 'var(--text-muted)' }}>
                  {connection.externalUsername || 'linked account'}
                </span>
                <button
                  type="button"
                  onClick={() => void disconnectPlatform(connection.platform)}
                  disabled={saving}
                  style={{
                    marginLeft: 'auto',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    fontFamily: font,
                    fontSize: TYPE.secondary,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Disconnect
                </button>
              </div>
            )
          })}
        </div>
      ) : null}

      <p style={{
        fontFamily: font,
        fontSize: TYPE.secondary,
        color: 'var(--text-muted)',
        margin: '6px 0 8px',
      }}>
        Publishing preference
      </p>
      <PublishModeOption
        checked={publishMode === 'review'}
        label="Review each post before it publishes"
        disabled={saving}
        onSelect={() => void savePublishMode('review')}
      />
      <PublishModeOption
        checked={publishMode === 'auto'}
        label="Post to YouTube Shorts automatically"
        disabled={saving}
        onSelect={() => void savePublishMode('auto')}
      />
      <p style={{
        fontFamily: font,
        fontSize: TYPE.secondary,
        color: 'var(--text-muted)',
        margin: '4px 0 16px',
        lineHeight: 1.45,
      }}>
        TikTok always needs your review before each post.
      </p>

      <Link
        href="/studio/promote"
        style={{
          fontFamily: font,
          fontSize: TYPE.secondary,
          color: 'var(--gold)',
          textDecoration: 'none',
        }}
      >
        Open promotion queue
      </Link>
    </div>
  )
}