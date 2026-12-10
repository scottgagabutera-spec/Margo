'use client'

import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { TYPE, UI_FONT } from '@/lib/fonts'
import { isTikTokPromoteAppAuditedClient } from '@/lib/promote/promote-publish-privacy'
import type { TikTokCreatorInfo } from '@/lib/promote/tiktok-creator-info'
import {
  defaultTikTokPublishPostDraft,
  privacyOptionsForTikTokStudio,
  validateTikTokPublishDraftForUi,
  TIKTOK_PUBLISH_TITLE_MAX,
  brandedContentBlocksPrivate,
  type TikTokPublishPostDraft,
} from '@/lib/promote/tiktok-publish-post'
import type { TikTokPrivacyLevel } from '@/lib/promote/tiktok-privacy'

const font = UI_FONT

export type TikTokCreatorInfoResponse = {
  creatorNickname: string | null
  creatorUsername: string | null
  creatorAvatarUrl: string | null
  privacyLevelOptions: TikTokPrivacyLevel[]
  commentDisabled: boolean
  duetDisabled: boolean
  stitchDisabled: boolean
  maxVideoPostDurationSec: number | null
}

function creatorFromResponse(raw: TikTokCreatorInfoResponse): TikTokCreatorInfo {
  return {
    creatorNickname: raw.creatorNickname,
    creatorUsername: raw.creatorUsername,
    creatorAvatarUrl: raw.creatorAvatarUrl,
    privacyLevelOptions: raw.privacyLevelOptions ?? [],
    commentDisabled: raw.commentDisabled,
    duetDisabled: raw.duetDisabled,
    stitchDisabled: raw.stitchDisabled,
    maxVideoPostDurationSec: raw.maxVideoPostDurationSec,
  }
}

function labelStyle(): CSSProperties {
  return {
    fontFamily: font,
    fontSize: TYPE.label,
    fontWeight: 600,
    color: 'var(--text-secondary)',
    marginBottom: 6,
  }
}

function hintStyle(): CSSProperties {
  return {
    fontFamily: font,
    fontSize: TYPE.secondary,
    color: 'var(--text-secondary)',
    lineHeight: 1.45,
    margin: '6px 0 0',
  }
}

function chipButton(active: boolean, disabled: boolean): CSSProperties {
  return {
    fontFamily: font,
    fontSize: TYPE.label,
    minHeight: 'var(--margo-touch-min)',
    padding: '8px 14px',
    borderRadius: '999px',
    border: `1px solid ${active ? 'var(--gold-border)' : 'var(--border)'}`,
    background: active ? 'var(--gold-faint)' : 'var(--surface-2)',
    color: active ? 'var(--gold)' : 'var(--text-secondary)',
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.55 : 1,
  }
}

export function PromoteTikTokPublishSection({
  active,
  disabled,
  videoDurationSec,
  draft,
  onDraftChange,
  onValidityChange,
}: {
  active: boolean
  disabled?: boolean
  videoDurationSec: number | null
  draft: TikTokPublishPostDraft
  onDraftChange: (next: TikTokPublishPostDraft) => void
  onValidityChange: (ok: boolean, errors: string[]) => void
}) {
  const [creator, setCreator] = useState<TikTokCreatorInfo | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const clientAudited = isTikTokPromoteAppAuditedClient()

  useEffect(() => {
    if (!active) {
      setCreator(null)
      setLoadError(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    void fetch('/api/promote/tiktok/creator-info', { credentials: 'include' })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as TikTokCreatorInfoResponse & { error?: string }
        if (!res.ok) throw new Error(body.error || 'Could not load TikTok account info')
        return body
      })
      .then((body) => {
        if (cancelled) return
        setCreator(creatorFromResponse(body))
      })
      .catch((err) => {
        if (cancelled) return
        setCreator(null)
        setLoadError(err instanceof Error ? err.message : 'Could not load TikTok account info')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [active])

  const privacyOptions = useMemo(
    () => (creator ? privacyOptionsForTikTokStudio(creator, clientAudited) : []),
    [creator, clientAudited],
  )

  const validation = useMemo(
    () => validateTikTokPublishDraftForUi(draft, creator, clientAudited, videoDurationSec),
    [draft, creator, clientAudited, videoDurationSec],
  )

  useEffect(() => {
    onValidityChange(validation.ok, validation.ok ? [] : validation.errors)
  }, [validation, onValidityChange])

  const brandedBlocksPrivate =
    draft.commercialDisclosure
    && draft.brandedContent
    && brandedContentBlocksPrivate(draft.privacyLevel)

  if (!active) return null

  const displayName =
    creator?.creatorNickname?.trim()
    || (creator?.creatorUsername ? `@${creator.creatorUsername.replace(/^@/, '')}` : null)
    || 'TikTok creator'

  return (
    <div
      style={{
        padding: '14px',
        borderRadius: 12,
        border: '1px solid var(--border)',
        background: 'var(--surface-2)',
      }}
    >
      <div style={{
        fontFamily: 'var(--font-sora), sans-serif',
        fontSize: TYPE.body,
        fontWeight: 600,
        color: 'var(--text)',
        marginBottom: 10,
      }}>
        TikTok post
      </div>

      {loading ? (
        <p style={hintStyle()}>Loading your TikTok account…</p>
      ) : null}
      {loadError ? (
        <p style={{ ...hintStyle(), color: 'var(--gold)' }}>{loadError}</p>
      ) : null}

      {creator ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          {creator.creatorAvatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={creator.creatorAvatarUrl}
              alt=""
              width={40}
              height={40}
              style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
            />
          ) : (
            <div style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              flexShrink: 0,
            }} />
          )}
          <div>
            <div style={{ fontFamily: font, fontSize: TYPE.body, fontWeight: 600, color: 'var(--text)' }}>
              {displayName}
            </div>
            <div style={{ fontFamily: font, fontSize: TYPE.secondary, color: 'var(--text-secondary)' }}>
              Posts to this TikTok account
            </div>
          </div>
        </div>
      ) : null}

      <div style={{ marginBottom: 12 }}>
        <div style={labelStyle()}>Title</div>
        <textarea
          value={draft.title}
          disabled={disabled || loading}
          onChange={(e) => onDraftChange({ ...draft, title: e.target.value })}
          placeholder="Write a title for TikTok"
          maxLength={TIKTOK_PUBLISH_TITLE_MAX}
          rows={3}
          style={{
            width: '100%',
            fontFamily: font,
            fontSize: TYPE.body,
            padding: '10px 12px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            resize: 'vertical',
            minHeight: 72,
          }}
        />
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={labelStyle()}>Who can view</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {privacyOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={disabled || privacyOptions.length <= 1}
              onClick={() => onDraftChange({ ...draft, privacyLevel: opt.value })}
              aria-pressed={draft.privacyLevel === opt.value}
              style={chipButton(draft.privacyLevel === opt.value, !!disabled || privacyOptions.length <= 1)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {!clientAudited ? (
          <p style={hintStyle()}>
            Stays private until Margo passes TikTok app review. Public options unlock after review.
          </p>
        ) : null}
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={labelStyle()}>Interactions</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {([
            ['allowComment', 'Comments', creator?.commentDisabled] as const,
            ['allowDuet', 'Duet', creator?.duetDisabled] as const,
            ['allowStitch', 'Stitch', creator?.stitchDisabled] as const,
          ]).map(([key, label, accountOff]) => (
            <label
              key={key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontFamily: font,
                fontSize: TYPE.secondary,
                color: 'var(--text)',
                opacity: accountOff ? 0.5 : 1,
              }}
            >
              <input
                type="checkbox"
                checked={draft[key]}
                disabled={disabled || accountOff}
                onChange={(e) => onDraftChange({ ...draft, [key]: e.target.checked })}
              />
              {label}
              {accountOff ? ' (off in TikTok app)' : ''}
            </label>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <label style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          fontFamily: font,
          fontSize: TYPE.secondary,
          color: 'var(--text)',
        }}
        >
          <input
            type="checkbox"
            checked={draft.commercialDisclosure}
            disabled={disabled}
            onChange={(e) => onDraftChange({
              ...draft,
              commercialDisclosure: e.target.checked,
              yourBrand: e.target.checked ? draft.yourBrand : false,
              brandedContent: e.target.checked ? draft.brandedContent : false,
            })}
          />
          <span>
            This video promotes goods or services (commercial content disclosure)
          </span>
        </label>
        {draft.commercialDisclosure ? (
          <div style={{ marginTop: 10, paddingLeft: 28, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ display: 'flex', gap: 10, fontFamily: font, fontSize: TYPE.secondary }}>
              <input
                type="checkbox"
                checked={draft.yourBrand}
                disabled={disabled}
                onChange={(e) => onDraftChange({ ...draft, yourBrand: e.target.checked })}
              />
              Your brand
            </label>
            <label style={{ display: 'flex', gap: 10, fontFamily: font, fontSize: TYPE.secondary }}>
              <input
                type="checkbox"
                checked={draft.brandedContent}
                disabled={disabled}
                onChange={(e) => onDraftChange({ ...draft, brandedContent: e.target.checked })}
              />
              Branded content
            </label>
            {brandedBlocksPrivate ? (
              <p style={{ ...hintStyle(), color: 'var(--gold)', marginTop: 0 }}>
                Branded content cannot be private. Choose public, followers, or mutual follows.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div style={{ marginBottom: 8 }}>
        <label style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          fontFamily: font,
          fontSize: TYPE.secondary,
          color: 'var(--text)',
        }}
        >
          <input
            type="checkbox"
            checked={draft.consentMusicUsage}
            disabled={disabled}
            onChange={(e) => onDraftChange({ ...draft, consentMusicUsage: e.target.checked })}
          />
          <span>
            Music Usage Confirmation: I confirm I have the rights to use the music in this video for TikTok.
          </span>
        </label>
        {draft.brandedContent ? (
          <label style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            fontFamily: font,
            fontSize: TYPE.secondary,
            color: 'var(--text)',
            marginTop: 10,
          }}
          >
            <input
              type="checkbox"
              checked={draft.consentBrandedPolicy}
              disabled={disabled}
              onChange={(e) => onDraftChange({ ...draft, consentBrandedPolicy: e.target.checked })}
            />
            <span>
              I agree to TikTok&apos;s Branded Content Policy for this post.
            </span>
          </label>
        ) : null}
      </div>

      {!validation.ok && validation.errors.length > 0 ? (
        <ul style={{
          margin: '10px 0 0',
          paddingLeft: 18,
          fontFamily: font,
          fontSize: TYPE.secondary,
          color: 'var(--gold)',
          lineHeight: 1.4,
        }}
        >
          {validation.errors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export { defaultTikTokPublishPostDraft }