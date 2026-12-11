'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { StageMomentCard } from '@/components/stage/stage-moment-card'
import { PROMOTE_SHORTS_LYRIC_PREVIEW_SCALE } from '@/lib/promote-shorts-card'
import { SpeakerIcon } from '@/components/speaker-icon'
import { MargoSongLine } from '@/components/margo-song-line'
import { toast } from 'sonner'
import {
  promoteErrorToast,
  promotePublishSuccessToast,
  promoteStatusToast,
} from '@/lib/promote/promote-ui-toast'
import { MargoMenuSheet } from '@/components/margo-menu-sheet'
import { MomentExportCustomizeBar } from '@/components/moment-export-customize-bar'
import { PromoteQueuePreviewFrame } from '@/components/promote/promote-queue-preview-frame'
import { TYPE, UI_FONT } from '@/lib/fonts'
import { playPromotePreviewSnippet } from '@/lib/promote/promote-preview-playback'
import { getAudioEngineState, stop, toggleMute } from '@/lib/audio-engine'
import { validatePromoteMomentAudio } from '@/lib/promote/moment-audio-ready'
import { useAudioEngine } from '@/hooks/useAudioEngine'
import { useSongAtmosphere } from '@/hooks/useSongAtmosphere'
import { livingAtmosphereOrNull } from '@/lib/atmosphere'
import { buildPromoteQueueMoment } from '@/lib/promote/build-queue-moment'
import {
  platformsPayloadFromSelection,
  publishQueueMomentVideo,
} from '@/lib/promote/publish-client'
import { clearMomentVideoCache } from '@/lib/moment-export/video/moment-video-cache'
import { PromoteQueuePlatformPicker } from '@/components/promote/promote-queue-platform-picker'
import { MargoCtaButton } from '@/components/margo-cta-button'
import { DEPTH_PAGE } from '@/lib/depth-page-brand'
import {
  PromotePublishPrivacySection,
  promotePublishPrivacyDefaults,
} from '@/components/promote/promote-publish-privacy-section'
import type { YouTubePublishPrivacy } from '@/lib/promote/promote-publish-privacy'
import { promoteVideoDurationSecFromSnippet } from '@/lib/promote/promote-export-duration'
import type { TikTokPublishPostDraft } from '@/lib/promote/tiktok-publish-post'
import {
  defaultTikTokPublishPostDraft,
  PromoteTikTokPublishSection,
} from '@/components/promote/promote-tiktok-publish-section'
import { hasPublishableSelection } from '@/lib/promote/queue-item-platforms'
import type { QueueItemPlatformRow } from '@/lib/promote/queue-item-platforms'
import type { PromotePlatform, PromoteQueueRow } from '@/lib/promote/types'
import { getPromotePlatformDef } from '@/lib/promote/platforms'
import type { AtmosphereId } from '@/lib/atmosphere'
import type { MomentShapeId } from '@/lib/moment/types'
import type { StageCardThemeId } from '@/lib/moment/stage-theme'

const font = UI_FONT
const PROMOTE_CARD_FOOTER_MIN_HEIGHT_PX = 52

function asStageTheme(id: string | null | undefined): StageCardThemeId {
  if (id === 'blush' || id === 'sage' || id === 'dusk' || id === 'gold') return id
  return 'gold'
}

export interface PromoteQueueUpdateOptions {
  silent?: boolean
}

interface PromoteQueueCardProps {
  item: PromoteQueueRow
  audioUrl?: string | null
  songId?: string | null
  snippetStart?: number | null
  snippetEnd?: number | null
  onUpdated: (options?: PromoteQueueUpdateOptions) => void | Promise<void>
  onPublishAbortRegister?: (abort: () => void) => () => void
  scrollActive?: boolean
  activePreviewCardId?: string | null
  onPreviewExclusive?: (queueId: string | null) => void
  onVisibilityReport?: (queueId: string, ratio: number) => void
}

export function PromoteQueueCard({
  item,
  audioUrl,
  songId,
  snippetStart,
  snippetEnd,
  onUpdated,
  onPublishAbortRegister,
  scrollActive = false,
  activePreviewCardId = null,
  onPreviewExclusive,
  onVisibilityReport,
}: PromoteQueueCardProps) {
  const [busy, setBusy] = useState<string | null>(null)
  const statusToastRef = useRef<string | number | null>(null)
  const [confirmPublish, setConfirmPublish] = useState(false)
  const [localStatus, setLocalStatus] = useState(item.status)
  const [themeId, setThemeId] = useState<StageCardThemeId>(
    asStageTheme(item.overrideThemeId ?? item.defaultThemeId),
  )
  const [atmosphereId, setAtmosphereId] = useState<AtmosphereId>(
    item.overrideAtmosphereId ?? item.defaultAtmosphereId,
  )
  const [shapeId, setShapeId] = useState<MomentShapeId>(item.overrideShapeId ?? item.defaultShapeId)
  const [selectedPlatforms, setSelectedPlatforms] = useState<PromotePlatform[]>(
    item.targets.filter((t) => t.status === 'pending' || t.status === 'publishing').map((t) => t.platform),
  )
  const [platformRows, setPlatformRows] = useState<QueueItemPlatformRow[]>([])
  const [youtubePrivacy, setYoutubePrivacy] = useState<YouTubePublishPrivacy>(
    promotePublishPrivacyDefaults.youtube,
  )
  const [tiktokDraft, setTiktokDraft] = useState<TikTokPublishPostDraft>(defaultTikTokPublishPostDraft)
  const [tiktokFormValid, setTiktokFormValid] = useState(false)
  const handleTiktokValidity = useCallback((ok: boolean) => {
    setTiktokFormValid(ok)
  }, [])

  const publishInFlightRef = useRef(false)
  const actionLockRef = useRef(false)
  const publishAbortRef = useRef<AbortController | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const onUpdatedRef = useRef(onUpdated)
  const prefsRef = useRef({ themeId, atmosphereId, shapeId, selectedPlatforms })

  useEffect(() => {
    onUpdatedRef.current = onUpdated
  }, [onUpdated])

  const resolvedSongId = songId ?? item.sourceSongId ?? null
  const resolvedStart = snippetStart ?? item.snippetStartSec ?? null
  const resolvedEnd = snippetEnd ?? item.snippetEndSec ?? null
  const songAtmosphere = useSongAtmosphere(resolvedSongId)

  useEffect(() => {
    prefsRef.current = { themeId, atmosphereId, shapeId, selectedPlatforms }
  }, [themeId, atmosphereId, shapeId, selectedPlatforms])

  useEffect(() => {
    setThemeId(asStageTheme(item.overrideThemeId ?? item.defaultThemeId))
    setAtmosphereId(item.overrideAtmosphereId ?? item.defaultAtmosphereId)
    setShapeId(item.overrideShapeId ?? item.defaultShapeId)
    setSelectedPlatforms(
      item.targets.filter((t) => t.status === 'pending' || t.status === 'publishing').map((t) => t.platform),
    )
    setPlatformRows([])
    setConfirmPublish(false)
    if (statusToastRef.current != null) {
      toast.dismiss(statusToastRef.current)
      statusToastRef.current = null
    }
    setLocalStatus(item.status)
  }, [item.id])

  useEffect(() => {
    if (publishInFlightRef.current) return
    setLocalStatus((prev) => {
      if (prev === 'approved' && item.status === 'pending_review') return prev
      if (prev === 'publishing' && item.status === 'approved') return prev
      return item.status
    })
  }, [item.status])

  const buildPreviewRow = useCallback((
    prefs: { themeId: StageCardThemeId; atmosphereId: AtmosphereId; shapeId: MomentShapeId },
  ): PromoteQueueRow => ({
    ...item,
    overrideThemeId: prefs.themeId,
    overrideAtmosphereId: prefs.atmosphereId,
    overrideShapeId: prefs.shapeId,
  }), [item])

  const playbackResolveCtx = useMemo(() => {
    if (!resolvedSongId) return undefined
    return {
      profileId: item.profileId,
      songId: resolvedSongId,
      songTitle: item.songTitle,
      artistName: item.artistName,
    }
  }, [item.profileId, item.songTitle, item.artistName, resolvedSongId])

  const previewRow = useMemo(
    () => buildPreviewRow({ themeId, atmosphereId, shapeId }),
    [buildPreviewRow, themeId, atmosphereId, shapeId],
  )

  const previewMoment = useMemo(
    () => buildPromoteQueueMoment(previewRow, {
      songId: resolvedSongId,
      audioUrl,
      snippetStart: resolvedStart,
      snippetEnd: resolvedEnd,
    }, playbackResolveCtx),
    [previewRow, resolvedSongId, audioUrl, resolvedStart, resolvedEnd, playbackResolveCtx],
  )

  const buildMomentForPublish = useCallback(() => {
    const prefs = prefsRef.current
    return buildPromoteQueueMoment(buildPreviewRow(prefs), {
      songId: resolvedSongId,
      audioUrl,
      snippetStart: resolvedStart,
      snippetEnd: resolvedEnd,
    }, playbackResolveCtx)
  }, [buildPreviewRow, resolvedSongId, audioUrl, resolvedStart, resolvedEnd, playbackResolveCtx])

  const canPlayInline = !!audioUrl?.trim()
    && !!resolvedSongId
    && resolvedStart != null
    && resolvedEnd != null
    && resolvedEnd > resolvedStart
  const playbackSongId = resolvedSongId
  const audioReady = useMemo(
    () => validatePromoteMomentAudio(previewMoment),
    [previewMoment],
  )

  const pushToast = useCallback((message: string) => {
    if (statusToastRef.current != null) toast.dismiss(statusToastRef.current)
    statusToastRef.current = promoteStatusToast(message)
  }, [])

  const pushErrorToast = useCallback((message: string) => {
    if (statusToastRef.current != null) {
      toast.dismiss(statusToastRef.current)
      statusToastRef.current = null
    }
    promoteErrorToast(message)
  }, [])

  const startPreviewPlayback = useCallback(() => {
    if (!canPlayInline || !audioUrl || !playbackSongId || resolvedStart == null || resolvedEnd == null) return
    playPromotePreviewSnippet({
      songId: playbackSongId,
      audioUrl,
      title: item.songTitle,
      artist: item.artistName,
      artwork: item.artworkUrl,
      lineIndex: 0,
      lineText: item.lyricText,
      startSec: resolvedStart,
      endSec: resolvedEnd,
      atmosphere: livingAtmosphereOrNull(atmosphereId !== 'still' ? atmosphereId : songAtmosphere),
      source: 'feed',
    }, playbackResolveCtx)
  }, [
    canPlayInline,
    audioUrl,
    playbackSongId,
    resolvedStart,
    resolvedEnd,
    item.songTitle,
    item.artistName,
    item.artworkUrl,
    item.lyricText,
    atmosphereId,
    songAtmosphere,
    playbackResolveCtx,
  ])

  const togglePreviewPlayback = useCallback(() => {
    if (!canPlayInline) {
      if (!audioReady.ok) pushErrorToast(audioReady.message)
      return
    }
    const s = getAudioEngineState()
    const sameCard = activePreviewCardId === item.id
    const same =
      sameCard
      && s.mode === 'snippet'
      && s.songId === playbackSongId
      && s.snippet?.startSec === resolvedStart
    if (same && s.playing) {
      toggleMute()
      return
    }
    if (activePreviewCardId !== item.id) {
      stop()
    }
    onPreviewExclusive?.(item.id)
    startPreviewPlayback()
  }, [
    canPlayInline,
    audioReady,
    activePreviewCardId,
    item.id,
    playbackSongId,
    resolvedStart,
    pushErrorToast,
    onPreviewExclusive,
    startPreviewPlayback,
  ])

  useEffect(() => {
    const el = cardRef.current
    if (!el || !onVisibilityReport) return
    const obs = new IntersectionObserver(
      (entries) => {
        const ratio = entries[0]?.intersectionRatio ?? 0
        onVisibilityReport(item.id, ratio)
      },
      { threshold: [0, 0.35, 0.55, 0.75, 1] },
    )
    obs.observe(el)
    return () => {
      obs.disconnect()
      onVisibilityReport(item.id, 0)
    }
  }, [item.id, onVisibilityReport])

  useEffect(() => {
    if (scrollActive || activePreviewCardId !== item.id) return
    const s = getAudioEngineState()
    if (s.mode === 'snippet' && s.songId === playbackSongId && s.playing) {
      stop()
      onPreviewExclusive?.(null)
    }
  }, [scrollActive, activePreviewCardId, item.id, playbackSongId, onPreviewExclusive])

  const saveOverrides = useCallback(async () => {
    const prefs = prefsRef.current
    const res = await fetch(`/api/promote/queue/${item.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        overrideThemeId: prefs.themeId,
        overrideAtmosphereId: prefs.atmosphereId,
        overrideShapeId: prefs.shapeId,
        selectedPlatforms: prefs.selectedPlatforms,
      }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(typeof body.error === 'string' ? body.error : 'Could not save changes')
    }
  }, [item.id])

  useEffect(() => {
    if (item.status !== 'pending_review' && item.status !== 'approved') return
    const timer = window.setTimeout(() => {
      void saveOverrides().catch((err) => {
        pushErrorToast(err instanceof Error ? err.message : 'Could not save changes')
      })
    }, 400)
    return () => window.clearTimeout(timer)
  }, [item.status, themeId, atmosphereId, shapeId, selectedPlatforms, saveOverrides, pushErrorToast])

  useEffect(() => {
    if (!busy) {
      if (statusToastRef.current != null) {
        toast.dismiss(statusToastRef.current)
        statusToastRef.current = null
      }
      return
    }
    pushToast(busy)
  }, [busy, pushToast])

  const handlePlatformsLoaded = useCallback((payload: {
    platforms: QueueItemPlatformRow[]
    selectedPlatforms: PromotePlatform[]
  }) => {
    setPlatformRows(payload.platforms)
    setSelectedPlatforms(payload.selectedPlatforms)
  }, [])

  const canPublishToSelection = hasPublishableSelection(platformRows, selectedPlatforms)
  const tiktokSelected = selectedPlatforms.includes('tiktok')
  const publishDurationSec = useMemo(
    () => promoteVideoDurationSecFromSnippet(resolvedStart, resolvedEnd),
    [resolvedStart, resolvedEnd],
  )
  const tiktokGateOk = !tiktokSelected || tiktokFormValid

  const cancelPublish = useCallback(() => {
    publishAbortRef.current?.abort()
    publishAbortRef.current = null
    publishInFlightRef.current = false
    setConfirmPublish(false)
    setBusy(null)
  }, [])

  useEffect(() => {
    if (!onPublishAbortRegister) return undefined
    return onPublishAbortRegister(cancelPublish)
  }, [onPublishAbortRegister, cancelPublish])

  useEffect(() => () => {
    publishAbortRef.current?.abort()
  }, [])

  const runPublish = useCallback(async () => {
    if (publishInFlightRef.current) return
    publishInFlightRef.current = true
    publishAbortRef.current?.abort()
    const ac = new AbortController()
    publishAbortRef.current = ac

    setBusy('Saving choices…')
    setConfirmPublish(false)

    setLocalStatus('publishing')
    try {
      await saveOverrides()
      if (ac.signal.aborted) throw new DOMException('Publish cancelled', 'AbortError')

      clearMomentVideoCache()
      const moment = buildMomentForPublish()
      const gate = validatePromoteMomentAudio(moment)
      if (!gate.ok) throw new Error(gate.message)

      setBusy('Creating Moment…')
      await publishQueueMomentVideo(
        item.id,
        moment,
        (msg) => {
          const short = msg.includes('%') ? msg.replace(/Creating video\s*/i, 'Creating Moment ') : msg
          setBusy(short.length > 48 ? short.slice(0, 48) : short)
        },
        ac.signal,
        {
          youtubePrivacy,
          platforms: platformsPayloadFromSelection(selectedPlatforms),
          tiktokPost: tiktokSelected
            ? {
                title: tiktokDraft.title,
                privacyLevel: tiktokDraft.privacyLevel,
                allowComment: tiktokDraft.allowComment,
                allowDuet: tiktokDraft.allowDuet,
                allowStitch: tiktokDraft.allowStitch,
                commercialDisclosure: tiktokDraft.commercialDisclosure,
                yourBrand: tiktokDraft.yourBrand,
                brandedContent: tiktokDraft.brandedContent,
                consentMusicUsage: tiktokDraft.consentMusicUsage,
                consentBrandedPolicy: tiktokDraft.consentBrandedPolicy,
              }
            : undefined,
        },
      )
      setBusy(null)
      promotePublishSuccessToast()
      await onUpdated({ silent: true })
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setBusy(null)
        setLocalStatus('approved')
        return
      }
      pushErrorToast(err instanceof Error ? err.message : 'Publish failed')
      setLocalStatus('approved')
      setBusy(null)
    } finally {
      publishInFlightRef.current = false
      if (publishAbortRef.current === ac) publishAbortRef.current = null
    }
  }, [
    item.id,
    saveOverrides,
    buildMomentForPublish,
    onUpdated,
    youtubePrivacy,
    tiktokDraft,
    tiktokSelected,
    selectedPlatforms,
    pushErrorToast,
  ])

  async function approve() {
    if (actionLockRef.current || publishInFlightRef.current || busy) return
    if (!audioReady.ok) {
      pushErrorToast(audioReady.message)
      return
    }
    actionLockRef.current = true
    setBusy('Approving…')
    try {
      await saveOverrides()
      const res = await fetch(`/api/promote/queue/${item.id}/approve`, {
        method: 'POST',
        credentials: 'include',
      })
      if (!res.ok) throw new Error('Approve failed')
      setLocalStatus('approved')
      promoteStatusToast('Approved — you can still change color or effect.')
      actionLockRef.current = false
      setBusy(null)
      await onUpdated({ silent: true })
    } catch (err) {
      actionLockRef.current = false
      if ((err as Error)?.name === 'AbortError') {
        setBusy(null)
        return
      }
      pushErrorToast(err instanceof Error ? err.message : 'Approve failed')
      setLocalStatus(item.status)
      setBusy(null)
    }
  }

  async function reject() {
    if (actionLockRef.current || publishInFlightRef.current || busy) return
    actionLockRef.current = true
    cancelPublish()
    setBusy('Rejecting…')
    await fetch(`/api/promote/queue/${item.id}/reject`, { method: 'POST', credentials: 'include' })
    actionLockRef.current = false
    setBusy(null)
    void onUpdated({ silent: true })
  }

  function requestPublish() {
    if (actionLockRef.current || publishInFlightRef.current || busy) return
    if (!audioReady.ok) {
      pushErrorToast(audioReady.message)
      return
    }
    setConfirmPublish(true)
  }

  async function dismissFromQueue() {
    if (actionLockRef.current || publishInFlightRef.current || localStatus === 'publishing') return
    if (typeof window !== 'undefined') {
      const ok = window.confirm('Remove this promotion from your queue?')
      if (!ok) return
    }
    actionLockRef.current = true
    setBusy('Removing…')
    try {
      const res = await fetch(`/api/promote/queue/${item.id}/dismiss`, {
        method: 'POST',
        credentials: 'include',
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(typeof body.error === 'string' ? body.error : 'Could not remove from queue')
      }
      setBusy(null)
      await onUpdated({ silent: true })
    } catch (err) {
      pushErrorToast(err instanceof Error ? err.message : 'Could not remove from queue')
      setBusy(null)
    } finally {
      actionLockRef.current = false
    }
  }

  const publishedTargets = item.targets.filter((t) => t.status === 'published' && t.externalPostUrl)
  const status = localStatus
  const isPublished = status === 'published' || status === 'partial'
  const canCustomizeVisuals = (status === 'pending_review' || status === 'approved') && !busy
  const showPlatformPicker = !isPublished && status !== 'rejected' && status !== 'failed'
  const canPublish = status === 'approved' || status === 'partial'
  const canApprove = status === 'pending_review'
  const isPublishing = status === 'publishing' || !!busy
  const actionsLocked = !!busy || isPublishing || isPublished
  const engine = useAudioEngine()
  const previewActive =
    engine.mode === 'snippet'
    && engine.songId === playbackSongId
    && engine.playing
  const rowBusyPlatforms = useMemo((): PromotePlatform[] | undefined => {
    if (!busy || busy === 'Approving…' || busy === 'Rejecting…' || busy === 'Removing…') {
      return undefined
    }
    return selectedPlatforms.filter((p) => p === 'youtube' || p === 'tiktok')
  }, [busy, selectedPlatforms])

  const primaryLabel = busy === 'Approving…'
    ? 'Approving…'
    : isPublishing || (busy && !busy.startsWith('Reject'))
      ? (busy || 'Publishing…')
      : canApprove
        ? 'Approve'
        : 'Publish'

  return (
    <div
      ref={cardRef}
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: DEPTH_PAGE.radiusCard,
        padding: DEPTH_PAGE.padX,
        marginBottom: DEPTH_PAGE.sectionGap,
        scrollMarginTop: 'calc(var(--nav-height, 72px) + 12px)',
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 10,
      }}>
        <div style={{
          fontFamily: 'var(--font-sora), sans-serif',
          fontSize: TYPE.body,
          fontWeight: 600,
          color: 'var(--text-secondary)',
          textTransform: 'none',
        }}>
          {isPublished ? 'Published' : status.replace(/_/g, ' ')}
        </div>
        {localStatus !== 'publishing' && !busy?.includes('Rendering') && (
          <MargoCtaButton
            variant="outline"
            onClick={() => {
              if (busy || publishInFlightRef.current) return
              void dismissFromQueue()
            }}
            style={{ flexShrink: 0, opacity: busy || publishInFlightRef.current ? 0.5 : 1 }}
          >
            Remove
          </MargoCtaButton>
        )}
      </div>
      <div style={{ margin: '0 0 10px' }}>
        <MargoSongLine title={item.songTitle} artist={item.artistName} layout="inline" />
      </div>

      <div style={{ position: 'relative', width: 'fit-content', margin: '0 auto' }}>
        <PromoteQueuePreviewFrame shapeId={shapeId}>
          <StageMomentCard
            lyric={previewMoment.lines[0]?.lyric || ''}
            songTitle={previewMoment.lines[0]?.songTitle || ''}
            artistName={previewMoment.lines[0]?.artistName || ''}
            artwork={previewMoment.lines[0]?.artworkUrl}
            vibeLabel={previewMoment.vibeLabel}
            hideVibeChrome
            previewVibeChip
            lyricPreviewScale={PROMOTE_SHORTS_LYRIC_PREVIEW_SCALE}
            cardThemeId={themeId}
            atmosphereId={atmosphereId}
            shapeId={shapeId}
            canPlay={false}
            effectOwnsFill
            style={{ width: '100%', height: '100%' }}
          />
        </PromoteQueuePreviewFrame>
        <button
          type="button"
          aria-label={previewActive && !engine.muted ? 'Mute preview' : 'Play preview'}
          onClick={() => togglePreviewPlayback()}
          disabled={!canPlayInline && audioReady.ok}
          style={{
            position: 'absolute',
            right: 10,
            bottom: 10,
            zIndex: 4,
            width: 44,
            height: 44,
            borderRadius: '999px',
            border: '1px solid var(--gold-border)',
            background: 'rgba(7, 6, 10, 0.72)',
            backdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: canPlayInline ? 'pointer' : 'not-allowed',
            opacity: canPlayInline ? 1 : 0.45,
            padding: 0,
          }}
        >
          <SpeakerIcon
            size={22}
            active={previewActive && !engine.muted}
            muted={!previewActive || engine.muted}
            color="var(--gold)"
          />
        </button>
      </div>
      {canCustomizeVisuals && (
        <MomentExportCustomizeBar
          cardThemeId={themeId}
          onThemeChange={setThemeId}
          exportAtmosphereId={atmosphereId}
          onExportAtmosphereChange={(next) => {
            const resolved = typeof next === 'function' ? next(atmosphereId) : next
            setAtmosphereId(resolved)
          }}
          shapeId={shapeId}
          onShapeChange={setShapeId}
          style={{ marginBottom: 10 }}
        />
      )}

      <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {showPlatformPicker ? (
          <div>
            <p style={{
              fontFamily: 'var(--font-sora), sans-serif',
              fontSize: TYPE.body,
              fontWeight: 600,
              color: 'var(--text)',
              margin: '0 0 8px',
            }}>
              Platforms
            </p>
            <PromoteQueuePlatformPicker
              queueId={item.id}
              shapeId={shapeId}
              disabled={actionsLocked}
              rowBusyPlatforms={rowBusyPlatforms}
              selected={selectedPlatforms}
              onSelectedChange={setSelectedPlatforms}
              onPlatformsLoaded={handlePlatformsLoaded}
            />
            {canCustomizeVisuals && !canPublishToSelection ? (
              <p style={{
                fontFamily: font,
                fontSize: TYPE.secondary,
                color: 'var(--gold)',
                margin: '8px 0 0',
                lineHeight: 1.4,
              }}>
                Select at least one connected platform that supports this size before approving or publishing.
              </p>
            ) : null}
          </div>
        ) : null}

        {showPlatformPicker ? (
          <PromotePublishPrivacySection
            showYouTube={selectedPlatforms.includes('youtube')}
            showTikTok={false}
            youtubePrivacy={youtubePrivacy}
            tiktokPrivacy={promotePublishPrivacyDefaults.tiktok}
            onYouTubePrivacy={setYoutubePrivacy}
            onTikTokPrivacy={() => {}}
            disabled={actionsLocked}
          />
        ) : null}

        {showPlatformPicker && tiktokSelected ? (
          <PromoteTikTokPublishSection
            active={tiktokSelected}
            disabled={actionsLocked}
            videoDurationSec={publishDurationSec}
            draft={tiktokDraft}
            onDraftChange={setTiktokDraft}
            onValidityChange={handleTiktokValidity}
          />
        ) : null}

        {publishedTargets.length > 0 && (
          <div style={{
            padding: '12px 14px',
            borderRadius: 12,
            border: '1px solid var(--gold-border)',
            background: 'var(--gold-faint)',
          }}>
            <p style={{
              fontFamily: font,
              fontSize: TYPE.secondary,
              fontWeight: 600,
              color: 'var(--text)',
              margin: '0 0 8px',
            }}>
              {status === 'partial' ? 'Published to some platforms' : 'Published'}
            </p>
            {publishedTargets.map((target) => {
              const label = getPromotePlatformDef(target.platform)?.label ?? target.platform
              if (!target.externalPostUrl) return null
              return (
                <a
                  key={target.id}
                  href={target.externalPostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'block',
                    fontFamily: font,
                    color: 'var(--gold)',
                    fontSize: TYPE.secondary,
                    marginBottom: 4,
                  }}
                >
                  View on {label} →
                </a>
              )
            })}
          </div>
        )}

        <div style={{
          display: 'flex',
          gap: 10,
          alignItems: 'center',
          minHeight: PROMOTE_CARD_FOOTER_MIN_HEIGHT_PX,
        }}>
          {isPublished ? (
            <span style={{
              flex: 1,
              textAlign: 'center',
              fontFamily: font,
              fontSize: TYPE.label,
              letterSpacing: '1.2px',
              textTransform: 'uppercase',
              color: 'var(--gold)',
            }}>
              Published
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  if (actionsLocked) return
                  if (canApprove) void approve()
                  else if (canPublish) requestPublish()
                }}
                disabled={
                  actionsLocked
                  || !canPublishToSelection
                  || (!canApprove && !canPublish)
                  || (canPublish && !tiktokGateOk)
                }
                style={{ ...primaryBtn, flex: 1, opacity: !canApprove && !canPublish ? 0.45 : 1 }}
              >
                {primaryLabel}
              </button>
              <button
                type="button"
                onClick={() => { if (!actionsLocked) void reject() }}
                disabled={actionsLocked}
                style={ghostBtn}
              >
                {busy === 'Rejecting…' ? 'Rejecting…' : 'Reject'}
              </button>
            </>
          )}
        </div>

      <MargoMenuSheet
        variant="confirm"
        open={confirmPublish}
        onOpenChange={(o) => { if (!o) cancelPublish() }}
        title="Publish now?"
        message="This sends your Moment to the platforms you selected. You cannot undo this from Margo."
        primaryLabel="Confirm publish"
        secondaryLabel="Not now"
        primaryTone="brand"
        onPrimary={() => { void runPublish() }}
        primaryBusy={!!busy}
        zIndex={340}
      />
      </div>
    </div>
  )
}

const primaryBtn: CSSProperties = {
  fontFamily: font,
  fontSize: TYPE.label,
  letterSpacing: '1.2px',
  textTransform: 'uppercase',
  padding: '10px 16px',
  borderRadius: '999px',
  border: '1px solid var(--gold-border)',
  background: 'var(--gold-faint)',
  color: 'var(--gold)',
  cursor: 'pointer',
}

const ghostBtn: CSSProperties = {
  ...primaryBtn,
  background: 'transparent',
  color: 'var(--text-secondary)',
  border: '1px solid var(--border)',
}
