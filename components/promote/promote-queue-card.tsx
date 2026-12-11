'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { flushSync } from 'react-dom'
import { StageMomentCard } from '@/components/stage/stage-moment-card'
import { SpeakerIcon } from '@/components/speaker-icon'
import { MargoSongLine } from '@/components/margo-song-line'
import { usePromotePremiumMessage } from '@/components/promote/promote-premium-message'
import {
  derivePromotePublishingSheetState,
  isPromotePublishBusy,
} from '@/lib/promote/promote-publishing-sheet-state'
import { derivePromoteActionPills } from '@/lib/promote/promote-queue-action-pills'
import { PromoteQueueActionPills } from '@/components/promote/promote-queue-action-pills'
import { getPromotePlatformDef } from '@/lib/promote/platforms'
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
import { PromoteQueuePlatformFrame } from '@/components/promote/promote-queue-platform-frame'
import { findFirstPromoteClientIssue } from '@/lib/promote/promote-queue-action-validation'
import { MargoCtaButton } from '@/components/margo-cta-button'
import { DEPTH_PAGE } from '@/lib/depth-page-brand'
import { promotePublishPrivacyDefaults } from '@/components/promote/promote-publish-privacy-section'
import type { YouTubePublishPrivacy } from '@/lib/promote/promote-publish-privacy'
import { promoteVideoDurationSecFromSnippet } from '@/lib/promote/promote-export-duration'
import type { TikTokPublishPostDraft } from '@/lib/promote/tiktok-publish-post'
import { defaultTikTokPublishPostDraft } from '@/components/promote/promote-tiktok-publish-section'
import type { QueueItemPlatformRow } from '@/lib/promote/queue-item-platforms'
import type { PromotePlatform, PromoteQueueRow } from '@/lib/promote/types'
import type { AtmosphereId } from '@/lib/atmosphere'
import type { MomentShapeId } from '@/lib/moment/types'
import type { StageCardThemeId } from '@/lib/moment/stage-theme'

const font = UI_FONT
const PROMOTE_CARD_FOOTER_MIN_HEIGHT_PX = 52

function workflowGlowFromQueueId(queueId: string): string {
  let hash = 0
  for (let i = 0; i < queueId.length; i += 1) {
    hash = (hash * 31 + queueId.charCodeAt(i)) >>> 0
  }
  const alpha = 0.08 + (hash % 5) * 0.01
  return `rgba(201, 162, 77, ${alpha.toFixed(2)})`
}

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
  const premiumMessage = usePromotePremiumMessage()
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
    item.targets
      .filter((t) => t.status === 'pending' || t.status === 'publishing' || t.status === 'failed')
      .map((t) => t.platform),
  )
  const [platformTab, setPlatformTab] = useState<'youtube' | 'tiktok' | 'instagram'>('youtube')
  const [clientValidationMessage, setClientValidationMessage] = useState<string | null>(null)
  const [fieldHighlight, setFieldHighlight] = useState<string | null>(null)
  const platformFrameScrollRef = useRef<HTMLDivElement>(null)
  const scrollByPlatformTab = useRef<Record<string, number>>({})
  const overrideSaveTimerRef = useRef<number | null>(null)
  const [platformRows, setPlatformRows] = useState<QueueItemPlatformRow[]>([])
  const [youtubePrivacy, setYoutubePrivacy] = useState<YouTubePublishPrivacy>(
    promotePublishPrivacyDefaults.youtube,
  )
  const [tiktokDraft, setTiktokDraft] = useState<TikTokPublishPostDraft>(defaultTikTokPublishPostDraft)
  const [tiktokFormValid, setTiktokFormValid] = useState(false)
  const [workflowActive, setWorkflowActive] = useState(false)
  const [publishSlotFailed, setPublishSlotFailed] = useState(false)
  const workflowScrollOnceRef = useRef(false)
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
      item.targets
        .filter((t) => t.status === 'pending' || t.status === 'publishing' || t.status === 'failed')
        .map((t) => t.platform),
    )
    setPlatformRows([])
    setConfirmPublish(false)
    premiumMessage.dismiss()
    setLocalStatus(item.status)
    setWorkflowActive(false)
    setPublishSlotFailed(false)
    workflowScrollOnceRef.current = false
  }, [item.id, premiumMessage])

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

  const busyForMessageRef = useRef<string | null>(null)
  busyForMessageRef.current = busy

  const showPromoteWarning = useCallback((
    text: string,
    action?: { label: string; onAction: () => void },
  ) => {
    if (isPromotePublishBusy(busyForMessageRef.current)) return
    premiumMessage.show({
      kind: 'warning',
      text,
      actionLabel: action?.label,
      onAction: action?.onAction,
    })
  }, [premiumMessage])

  const requestPublishRef = useRef<() => void>(() => {})

  const scrollCardIntoViewOnce = useCallback(() => {
    if (workflowScrollOnceRef.current) return
    workflowScrollOnceRef.current = true
    cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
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
      if (!audioReady.ok) showPromoteWarning(audioReady.message)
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
    showPromoteWarning,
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
    if (item.status !== 'pending_review' && item.status !== 'approved' && item.status !== 'partial') return
    if (overrideSaveTimerRef.current) window.clearTimeout(overrideSaveTimerRef.current)
    overrideSaveTimerRef.current = window.setTimeout(() => {
      overrideSaveTimerRef.current = null
      void saveOverrides().catch((err) => {
        // Overrides save silently; queue will reflect on next open.
        console.warn(err)
      })
    }, 400)
    return () => {
      if (overrideSaveTimerRef.current) window.clearTimeout(overrideSaveTimerRef.current)
    }
  }, [item.status, themeId, atmosphereId, shapeId, selectedPlatforms, saveOverrides])

  const flushOverrides = useCallback(async () => {
    if (overrideSaveTimerRef.current) {
      window.clearTimeout(overrideSaveTimerRef.current)
      overrideSaveTimerRef.current = null
    }
    await saveOverrides()
  }, [saveOverrides])

  const lastValidationTabRef = useRef<'youtube' | 'tiktok'>('youtube')

  const handlePlatformsLoaded = useCallback((payload: {
    platforms: QueueItemPlatformRow[]
    selectedPlatforms: PromotePlatform[]
  }) => {
    setPlatformRows(payload.platforms)
    setSelectedPlatforms(payload.selectedPlatforms)
  }, [])

  const tiktokSelected = selectedPlatforms.includes('tiktok')
  const publishDurationSec = useMemo(
    () => promoteVideoDurationSecFromSnippet(resolvedStart, resolvedEnd),
    [resolvedStart, resolvedEnd],
  )
  const tiktokNeedsAttention = tiktokSelected && !tiktokFormValid
  const tiktokOnlyPreview = selectedPlatforms.length === 1 && selectedPlatforms.includes('tiktok')
  const youtubeAndTiktok = selectedPlatforms.includes('youtube') && selectedPlatforms.includes('tiktok')

  const selectPlatformTab = useCallback((next: 'youtube' | 'tiktok' | 'instagram') => {
    scrollByPlatformTab.current[platformTab] = platformFrameScrollRef.current?.scrollTop ?? 0
    setPlatformTab(next)
  }, [platformTab])

  useLayoutEffect(() => {
    const frame = platformFrameScrollRef.current
    if (!frame) return
    frame.scrollTo({ top: scrollByPlatformTab.current[platformTab] ?? 0 })
  }, [platformTab])

  const scrollToPromoteFieldInFrame = useCallback((field: string) => {
    const frame = platformFrameScrollRef.current
    if (!frame) return
    requestAnimationFrame(() => {
      const el = frame.querySelector<HTMLElement>(`[data-promote-field="${field}"]`)
      if (!el) return
      frame.scrollTo({
        top: Math.max(0, el.offsetTop - 12),
        behavior: 'smooth',
      })
    })
  }, [])

  const runClientValidationOrNull = useCallback(() => {
    const issue = findFirstPromoteClientIssue({
      platformRows,
      selectedPlatforms,
      tiktokSelected,
      tiktokDraft,
      tiktokCreator: null,
      tiktokClientAudited: false,
      videoDurationSec: publishDurationSec,
    })
    if (!issue) {
      setClientValidationMessage(null)
      setFieldHighlight(null)
      return null
    }
    scrollByPlatformTab.current[platformTab] = platformFrameScrollRef.current?.scrollTop ?? 0
    lastValidationTabRef.current = issue.tab
    flushSync(() => {
      setPlatformTab(issue.tab)
      setClientValidationMessage(issue.message)
      setFieldHighlight(issue.field)
    })
    scrollToPromoteFieldInFrame(issue.field)
    return issue
  }, [
    platformRows,
    platformTab,
    selectedPlatforms,
    tiktokSelected,
    tiktokDraft,
    publishDurationSec,
    scrollToPromoteFieldInFrame,
  ])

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

    setBusy('Creating Moment…')
    setConfirmPublish(false)
    setWorkflowActive(true)
    setPublishSlotFailed(false)
    scrollCardIntoViewOnce()

    setLocalStatus('publishing')
    try {
      await flushOverrides()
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
          if (/loading audio/i.test(msg)) {
            setBusy('Creating Moment…')
            return
          }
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
      setPublishSlotFailed(false)
      setWorkflowActive(false)
      await onUpdated({ silent: true })
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setBusy(null)
        setLocalStatus('approved')
        setWorkflowActive(false)
        return
      }
      setPublishSlotFailed(true)
      setLocalStatus('approved')
      setWorkflowActive(false)
      setBusy(null)
    } finally {
      publishInFlightRef.current = false
      if (publishAbortRef.current === ac) publishAbortRef.current = null
    }
  }, [
    item.id,
    flushOverrides,
    buildMomentForPublish,
    onUpdated,
    youtubePrivacy,
    tiktokDraft,
    tiktokSelected,
    selectedPlatforms,
    scrollCardIntoViewOnce,
  ])

  async function approve() {
    if (actionLockRef.current || publishInFlightRef.current || busy) return
    if (!audioReady.ok) {
      showPromoteWarning(audioReady.message)
      return
    }
    if (runClientValidationOrNull()) return
    setWorkflowActive(true)
    scrollCardIntoViewOnce()
    actionLockRef.current = true
    setBusy('Approving…')
    try {
      await flushOverrides()
      const res = await fetch(`/api/promote/queue/${item.id}/approve`, {
        method: 'POST',
        credentials: 'include',
      })
      if (!res.ok) throw new Error('Approve failed')
      setLocalStatus('approved')
      actionLockRef.current = false
      setBusy(null)
      await onUpdated({ silent: true })
    } catch (err) {
      actionLockRef.current = false
      if ((err as Error)?.name === 'AbortError') {
        setBusy(null)
        return
      }
      showPromoteWarning(err instanceof Error ? err.message : 'Approve failed')
      setLocalStatus(item.status)
      setWorkflowActive(false)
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
    setWorkflowActive(false)
    setPublishSlotFailed(false)
    void onUpdated({ silent: true })
  }

  function requestPublish() {
    if (actionLockRef.current || publishInFlightRef.current || busy) return
    if (!audioReady.ok) {
      showPromoteWarning(audioReady.message)
      return
    }
    if (runClientValidationOrNull()) return
    setPublishSlotFailed(false)
    setWorkflowActive(true)
    scrollCardIntoViewOnce()
    setConfirmPublish(true)
  }

  requestPublishRef.current = requestPublish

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
      showPromoteWarning(err instanceof Error ? err.message : 'Could not remove from queue')
      setBusy(null)
    } finally {
      actionLockRef.current = false
    }
  }

  const status = localStatus
  const isPublished = status === 'published' || status === 'partial'
  const canCustomizeVisuals = (
    status === 'pending_review'
    || status === 'approved'
    || status === 'partial'
  ) && !busy
  const showPlatformFrame = status !== 'rejected' && status !== 'cancelled'
  const canPublish = status === 'approved' || status === 'partial'
  const canApprove = status === 'pending_review'
  const isPublishing = status === 'publishing' || !!busy
  const actionsLocked = !!busy || isPublishing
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

  const publishYouTube = selectedPlatforms.includes('youtube')
  const publishTikTok = selectedPlatforms.includes('tiktok')
  const publishingSheet = useMemo(
    () => derivePromotePublishingSheetState({ busy, publishYouTube, publishTikTok }),
    [busy, publishYouTube, publishTikTok],
  )

  useEffect(() => {
    if (publishingSheet.open) premiumMessage.dismiss()
  }, [publishingSheet.open, premiumMessage])

  useEffect(() => {
    if (!clientValidationMessage || publishingSheet.open) return
    const platform = lastValidationTabRef.current
    const def = getPromotePlatformDef(platform)
    const canSwitchShape =
      fieldHighlight === 'platform'
      && def?.shapes?.length
      && clientValidationMessage.toLowerCase().includes('needs')
    showPromoteWarning(
      clientValidationMessage,
      canSwitchShape && def?.shapes?.[0]
        ? {
          label: 'Switch',
          onAction: () => {
            setShapeId(def.shapes![0]!)
            setClientValidationMessage(null)
            premiumMessage.dismiss()
          },
        }
        : undefined,
    )
  }, [clientValidationMessage, fieldHighlight, publishingSheet.open, premiumMessage, showPromoteWarning])

  const actionPills = derivePromoteActionPills({
    status,
    busy,
    publishFailed: publishSlotFailed,
    selectedPlatforms,
    targets: item.targets,
  })

  const cardWorking = workflowActive && status !== 'rejected' && status !== 'cancelled'

  return (
    <div
      ref={cardRef}
      style={{
        background: cardWorking ? workflowGlowFromQueueId(item.id) : 'var(--surface)',
        border: cardWorking ? '1px solid var(--gold-border)' : '1px solid var(--border)',
        borderRadius: DEPTH_PAGE.radiusCard,
        padding: DEPTH_PAGE.padX,
        marginBottom: DEPTH_PAGE.sectionGap,
        scrollMarginTop: 'calc(var(--nav-height, 72px) + 12px)',
        overflowAnchor: 'none',
        boxShadow: cardWorking ? '0 0 28px rgba(201, 162, 77, 0.22)' : undefined,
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          {cardWorking ? (
            <span style={{
              fontFamily: font,
              fontSize: TYPE.secondary,
              fontWeight: 600,
              color: 'var(--gold)',
              letterSpacing: '0.08em',
            }}>
              Working
            </span>
          ) : null}
          {canApprove && !busy ? (
            <button
              type="button"
              onClick={() => { if (!actionsLocked) void reject() }}
              style={{
                fontFamily: font,
                fontSize: TYPE.secondary,
                color: 'var(--text-muted)',
                background: 'none',
                border: 'none',
                padding: '8px 4px',
                minHeight: 44,
                cursor: 'pointer',
              }}
            >
              Reject
            </button>
          ) : null}
        {localStatus !== 'publishing' && !busy?.includes('Rendering') && (
          <MargoCtaButton
            variant="outline"
            onClick={() => {
              if (busy || publishInFlightRef.current) return
              void dismissFromQueue()
            }}
            style={{ flexShrink: 0, opacity: busy || publishInFlightRef.current ? 0.5 : 1 }}
          >
            {isPublished ? 'Remove from Margo' : 'Remove'}
          </MargoCtaButton>
        )}
        </div>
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
            lyricPreviewScale={1}
            hideShortsMark={tiktokOnlyPreview}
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
      {youtubeAndTiktok ? (
        <p style={{
          fontFamily: font,
          fontSize: TYPE.secondary,
          color: 'var(--text-muted)',
          textAlign: 'center',
          margin: '6px auto 0',
          maxWidth: 360,
          lineHeight: 1.4,
        }}>
          The TikTok version is exported without the Margo mark.
        </p>
      ) : null}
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
        {showPlatformFrame ? (
          <PromoteQueuePlatformFrame
            queueId={item.id}
            shapeId={shapeId}
            itemTargets={item.targets}
            disabled={actionsLocked}
            rowBusyPlatforms={rowBusyPlatforms}
            selected={selectedPlatforms}
            onSelectedChange={setSelectedPlatforms}
            onPlatformsLoaded={handlePlatformsLoaded}
            youtubePrivacy={youtubePrivacy}
            onYouTubePrivacy={setYoutubePrivacy}
            tiktokDraft={tiktokDraft}
            onTiktokDraftChange={setTiktokDraft}
            onTiktokValidityChange={handleTiktokValidity}
            tiktokNeedsAttention={tiktokNeedsAttention}
            publishDurationSec={publishDurationSec}
            activeTab={platformTab}
            onActiveTabChange={selectPlatformTab}
            scrollRef={platformFrameScrollRef}
            fieldHighlight={fieldHighlight}
            publishingSheet={publishingSheet}
            onPublishingRetry={() => requestPublish()}
          />
        ) : null}

        {showPlatformFrame ? (
          <PromoteQueueActionPills
            approveSlot={actionPills.approve}
            publishSlot={actionPills.publish}
            onApprove={() => { if (!actionsLocked) void approve() }}
            onPublish={() => {
              if (actionsLocked && actionPills.publish !== 'retry') return
              if (actionPills.publish === 'retry') void runPublish()
              else requestPublish()
            }}
            approveDisabled={actionPills.approve !== 'approve' || actionsLocked}
            publishDisabled={
              actionPills.publish === 'disabled'
              || actionPills.publish === 'published'
              || (actionsLocked && actionPills.publish !== 'retry')
            }
          />
        ) : (
          <div style={{ height: PROMOTE_CARD_FOOTER_MIN_HEIGHT_PX, minHeight: PROMOTE_CARD_FOOTER_MIN_HEIGHT_PX }} />
        )}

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

