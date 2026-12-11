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
import { MargoPromoteCheckbox, MargoPromoteSwitch } from '@/components/promote/margo-promote-control'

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
  /** Server truth for TikTok app review (matches publish API). */
  promoteAppAudited?: boolean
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
  highlightTitle,
  highlightMusic,
}: {
  active: boolean
  disabled?: boolean
  videoDurationSec: number | null
  draft: TikTokPublishPostDraft
  onDraftChange: (next: TikTokPublishPostDraft) => void
  onValidityChange: (ok: boolean) => void
  highlightTitle?: boolean
  highlightMusic?: boolean
}) {
  const [creator, setCreator] = useState<TikTokCreatorInfo | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [serverAudited, setServerAudited] = useState<boolean | null>(null)
  const clientAudited =
    serverAudited === null
      ? isTikTokPromoteAppAuditedClient()
      : serverAudited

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
        setServerAudited(body.promoteAppAudited === true)
        if (body.promoteAppAudited !== true && draft.privacyLevel !== 'SELF_ONLY') {
          onDraftChange({ ...draft, privacyLevel: 'SELF_ONLY' })
        }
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
    onValidityChange(validation.ok)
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
          data-promote-field="tiktok-title"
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
            border: `1px solid ${highlightTitle ? 'var(--gold-border)' : 'var(--border)'}`,
            background: 'var(--surface)',
            color: 'var(--text)',
            resize: 'vertical',
            minHeight: 72,
          }}
        />
        {highlightTitle ? (
          <p style={{ ...hintStyle(), color: 'var(--gold)', marginTop: 4 }}>Add a title for TikTok.</p>
        ) : null}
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
            Posts go to your TikTok as private. Open TikTok to make a post public.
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
            <MargoPromoteSwitch
              key={key}
              checked={draft[key]}
              disabled={disabled || accountOff}
              dimmed={!!accountOff}
              onChange={(next) => onDraftChange({ ...draft, [key]: next })}
              label={`${label}${accountOff ? ' (off in TikTok app)' : ''}`}
            />
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <MargoPromoteCheckbox
          checked={draft.commercialDisclosure}
          disabled={disabled}
          onChange={(next) => onDraftChange({
            ...draft,
            commercialDisclosure: next,
            yourBrand: next ? draft.yourBrand : false,
            brandedContent: next ? draft.brandedContent : false,
          })}
          label="This video promotes goods or services (commercial content disclosure)"
        />
        {draft.commercialDisclosure ? (
          <div style={{ marginTop: 10, paddingLeft: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <MargoPromoteCheckbox
              checked={draft.yourBrand}
              disabled={disabled}
              onChange={(next) => onDraftChange({ ...draft, yourBrand: next })}
              label="Your brand"
            />
            <MargoPromoteCheckbox
              checked={draft.brandedContent}
              disabled={disabled}
              onChange={(next) => onDraftChange({ ...draft, brandedContent: next })}
              label="Branded content"
            />
            {brandedBlocksPrivate ? (
              <p style={{ ...hintStyle(), color: 'var(--gold)', marginTop: 0 }}>
                Branded content cannot be private. Choose public, followers, or mutual follows.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div style={{ marginBottom: 8 }}>
        <div data-promote-field="tiktok-music">
          <MargoPromoteCheckbox
            checked={draft.consentMusicUsage}
            disabled={disabled}
            highlight={highlightMusic}
            onChange={(next) => onDraftChange({ ...draft, consentMusicUsage: next })}
            label="Music usage confirmation: I have the rights to use the music in this video for TikTok."
          />
          {highlightMusic ? (
            <p style={{ ...hintStyle(), color: 'var(--gold)', marginTop: 4 }}>Confirm music usage before posting.</p>
          ) : null}
        </div>
        {draft.brandedContent ? (
          <MargoPromoteCheckbox
            checked={draft.consentBrandedPolicy}
            disabled={disabled}
            onChange={(next) => onDraftChange({ ...draft, consentBrandedPolicy: next })}
            label="I agree to TikTok's Branded Content Policy for this post."
          />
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