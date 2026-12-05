'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRightIcon } from '@/components/icons'
import { StageMomentCard } from '@/components/stage/stage-moment-card'
import { playPromotePreviewSnippet } from '@/lib/promote/promote-preview-playback'
import { useSnippetPlaybackUi } from '@/hooks/useAudioEngine'
import { useSongAtmosphere } from '@/hooks/useSongAtmosphere'
import { livingAtmosphereOrNull } from '@/lib/atmosphere'
import { MomentExportCustomizeBar } from '@/components/moment-export-customize-bar'
import { MomentVibeRow } from '@/components/moment-vibe-row'
import { MomentExportPreviewFrame } from '@/components/moment-export-preview-frame'
import { MomentStudioScreen } from '@/components/moment/moment-studio-screen'
import { useMomentStudioExport } from '@/hooks/useMomentStudioExport'
import { MomentActionMenu, type MomentActionMenuItem } from '@/components/moment-action-menu'
import { MomentOutreachActions } from '@/components/moment-outreach-actions'
import { recordCardExport } from '@/lib/engagement/card-exports'
import {
  normalizeLine,
  type MomentLineInput,
  type NormalizedLine,
} from '@/lib/moment-export/render-moment'
import {
  saveMargoMomentImage,
  shareMargoMomentImage,
} from '@/lib/moment-export/save-moment-image'
import type { MargoMoment } from '@/lib/moment/types'
import type { AtmosphereId } from '@/lib/atmosphere'
import type { MomentShapeId } from '@/lib/moment/types'
import type { StageCardThemeId } from '@/lib/moment/stage-theme'
import {
  buildMargoMomentFromExportProps,
  canShareImageFiles,
  MOMENT_VIBE_PICKER_OPTIONS,
  resolveMomentListen,
} from '@/lib/moment'
import {
  prepareMargoMomentVideoShare,
  sharePreparedMomentVideo,
  canShareVideoFiles,
} from '@/lib/moment-export/save-moment-video'
import { probeMomentVideoCapability } from '@/lib/moment-export/video/capabilities'
import { momentHasPlayableSnippet } from '@/lib/moment-export/timeline/build-moment-timeline'
import { momentUsesVisualLoopExport } from '@/lib/moment-export/visual-loop-export'
import { buildMomentExportActionItems, buildMomentShareActionItems } from '@/lib/moment/share-action-items'
import {
  MomentVideoReadySheet,
  type MomentVideoReadyMode,
} from '@/components/moment-video-ready-sheet'
import { triggerFileDownload } from '@/lib/moment-export/trigger-file-download'
import {
  toastMomentExportFailed,
  toastMomentImageSaved,
  toastMomentShared,
  toastMomentShareFailed,
  toastMomentVideoSaved,
} from '@/lib/moment-export/moment-export-toasts'
import { trackEvent } from '@/lib/analytics/track'
import { savePostExportPrefsClient } from '@/lib/promote/client-export-prefs'
import type { PromotePlatform } from '@/lib/promote/types'
import { createStoryFromPost } from '@/lib/stories/create-story-client'
import { useMomentSongExportDefaults } from '@/lib/moment-export-defaults'
import { toast } from 'sonner'

interface MomentShareStudioProps {
  moment?: MargoMoment | null
  lines?: MomentLineInput[]
  lyric?: string
  song?: string
  artist?: string
  artwork?: string | null
  postId?: string
  vibeLabel?: string | null
  compact?: boolean
  /** modal = feed / compose export sheet: preview then actions; menus portal downward */
  layout?: 'default' | 'modal'
  onShareMenuOpen?: () => void
  onShared?: () => void
  onExported?: () => void
  /** Active verified artist viewing their own persisted Moment */
  enablePromote?: boolean
  onDismiss?: () => void
}

export function MomentShareStudio({
  moment: momentProp,
  lines,
  lyric = '',
  song = '',
  artist = '',
  artwork = null,
  postId,
  vibeLabel,
  compact = false,
  layout = 'default',
  onShareMenuOpen,
  onShared,
  onExported,
  enablePromote = false,
  onDismiss,
}: MomentShareStudioProps) {
  const router = useRouter()
  const [cardThemeId, setCardThemeId] = useState<StageCardThemeId>('gold')
  const [exportAtmosphereId, setExportAtmosphereId] = useState<AtmosphereId>('still')
  const [shapeId, setShapeId] = useState<MomentShapeId>('square')
  const [exportVibeLabel, setExportVibeLabel] = useState<string | null>(null)
  const [lineIndex, setLineIndex] = useState(0)
  const [exportBusy, setExportBusy] = useState(false)
  const [shareBusy, setShareBusy] = useState(false)
  const [videoProgress, setVideoProgress] = useState<string | null>(null)
  const [canShareImg, setCanShareImg] = useState(false)
  const [canShareVid, setCanShareVid] = useState(false)
  const [canExportVideo, setCanExportVideo] = useState(false)
  const [videoUnavailableHint, setVideoUnavailableHint] = useState('Not available on this device')
  const [mediaReadySheet, setMediaReadySheet] = useState<{
    mode: MomentVideoReadyMode
    previewUrl: string
    file: File
    silent?: boolean
  } | null>(null)
  const [openMenu, setOpenMenu] = useState<'save' | 'share' | null>(null)
  const videoAbortRef = useRef<AbortController | null>(null)

  const resolvedPostId = momentProp?.postId ?? postId

  const lineSource = momentProp
    ? momentProp.lines.map((l) => ({
      lyric: l.lyric,
      songName: l.songTitle,
      artistName: l.artistName,
      artworkUrl: l.artworkUrl,
    }))
    : lines

  const momentLines = useMemo<NormalizedLine[]>(() => {
    const fromProp = (lineSource || []).map(normalizeLine).filter((l) => l.lyric.trim().length > 0)
    if (fromProp.length > 0) {
      if (!artwork) return fromProp
      return fromProp.map((l) => ({ ...l, artworkUrl: l.artworkUrl || artwork }))
    }
    if (lyric.trim()) {
      return [{ lyric, songTitle: song, artistName: artist, artworkUrl: artwork || null }]
    }
    return []
  }, [lineSource, lyric, song, artist, artwork])

  const isMulti = momentLines.length > 1
  const previewIndex = isMulti ? lineIndex : 0
  const previewLine = momentLines[previewIndex]

  const baseMoment = useMemo<MargoMoment | null>(() => {
    if (momentProp) return momentProp
    if (momentLines.length === 0) return null
    return buildMargoMomentFromExportProps({
      lines: momentLines,
      postId: resolvedPostId,
      vibeLabel: exportVibeLabel ?? vibeLabel,
    })
  }, [momentProp, momentLines, resolvedPostId, exportVibeLabel, vibeLabel])

  const exportMoment = useMemo<MargoMoment | null>(() => {
    if (!baseMoment || !previewLine) return baseMoment
    return {
      ...baseMoment,
      lines: [{
        lyric: previewLine.lyric,
        songTitle: previewLine.songTitle,
        artistName: previewLine.artistName,
        artworkUrl: previewLine.artworkUrl ?? null,
        songId: baseMoment.lines[previewIndex]?.songId ?? null,
        audioUrl: baseMoment.lines[previewIndex]?.audioUrl ?? null,
        snippetStart: baseMoment.lines[previewIndex]?.snippetStart ?? null,
        snippetEnd: baseMoment.lines[previewIndex]?.snippetEnd ?? null,
      }],
      themeId: cardThemeId,
      shapeId,
      exportAtmosphereId,
      vibeLabel: exportVibeLabel ?? baseMoment.vibeLabel ?? vibeLabel ?? null,
      seedKey: resolvedPostId ? `${resolvedPostId}:line${previewIndex}` : baseMoment.seedKey,
    }
  }, [baseMoment, previewLine, cardThemeId, shapeId, exportAtmosphereId, exportVibeLabel, vibeLabel, resolvedPostId, previewIndex])

  const hasSnippet = exportMoment ? momentHasPlayableSnippet(exportMoment) : false
  const hasVisualLoopExport = exportMoment ? momentUsesVisualLoopExport(exportMoment) : false
  const canClipExport = hasSnippet || hasVisualLoopExport
  const isMargoCatalog = !!exportMoment?.lines[0]?.songId
  const cardStudioExport = useMomentStudioExport(exportMoment, hasSnippet, isMargoCatalog)
  const cardThirdPartyStill = !isMargoCatalog && exportAtmosphereId === 'still'

  const listen = useMemo(
    () => (exportMoment ? resolveMomentListen(exportMoment) : null),
    [exportMoment],
  )
  const canPlayInline = listen?.canPlayInline ?? false
  const playbackKey = listen?.songId || listen?.audioUrl || ''
  const previewLyric = exportMoment?.lines[0]?.lyric ?? null
  const { playing, buffering } = useSnippetPlaybackUi(
    canPlayInline ? playbackKey : null,
    canPlayInline ? previewLyric : null,
  )
  const songAtmosphere = useSongAtmosphere(canPlayInline ? listen?.songId : null)
  const catalogSongId = exportMoment?.lines[0]?.songId ?? null
  useMomentSongExportDefaults({
    linkedSongId: catalogSongId,
    songAtmosphere,
    isMargoCatalog: !!catalogSongId,
    setExportAtmosphereId,
    setCardThemeId,
    setShapeId,
    vibeLabel: exportVibeLabel ?? vibeLabel,
    lockedAtmosphereId: momentProp?.exportAtmosphereId ?? null,
  })

  const startPreviewPlayback = useCallback(() => {
    if (!canPlayInline || !listen?.audioUrl || listen.snippetStart == null || listen.snippetEnd == null) return
    const line = exportMoment?.lines[0]
    if (!line) return
    playPromotePreviewSnippet({
      songId: listen.songId || listen.audioUrl,
      audioUrl: listen.audioUrl,
      title: line.songTitle,
      artist: line.artistName,
      artwork: line.artworkUrl,
      lineIndex: 0,
      lineText: line.lyric,
      startSec: listen.snippetStart,
      endSec: listen.snippetEnd,
      atmosphere: livingAtmosphereOrNull(songAtmosphere),
      source: 'feed',
    })
  }, [
    canPlayInline,
    listen?.audioUrl,
    listen?.songId,
    listen?.snippetStart,
    listen?.snippetEnd,
    exportMoment?.lines,
    songAtmosphere,
  ])

  const snippetIdentity = canPlayInline && listen?.audioUrl && listen.snippetStart != null && listen.snippetEnd != null
    ? `${listen.songId || listen.audioUrl}|${listen.snippetStart}|${listen.snippetEnd}`
    : null
  const startPreviewPlaybackRef = useRef(startPreviewPlayback)
  startPreviewPlaybackRef.current = startPreviewPlayback

  useEffect(() => {
    if (!snippetIdentity) return
    startPreviewPlaybackRef.current()
  }, [snippetIdentity])

  const persistExportPrefs = useCallback(() => {
    if (!resolvedPostId) return
    savePostExportPrefsClient({
      postId: resolvedPostId,
      exportShapeId: shapeId,
      exportThemeId: cardThemeId,
      exportAtmosphereId,
    })
  }, [resolvedPostId, shapeId, cardThemeId, exportAtmosphereId])

  useEffect(() => {
    setExportVibeLabel(momentProp?.vibeLabel ?? vibeLabel ?? null)
    const tid = momentProp?.themeId
    const stageTheme: StageCardThemeId =
      tid === 'blush' || tid === 'sage' || tid === 'dusk' || tid === 'gold' ? tid : 'gold'
    setCardThemeId(stageTheme)
    if (momentProp?.shapeId) setShapeId(momentProp.shapeId)
    if (momentProp?.exportAtmosphereId) setExportAtmosphereId(momentProp.exportAtmosphereId)
    setCanShareImg(canShareImageFiles())
    setCanShareVid(canShareVideoFiles())
    let cancelled = false
    void probeMomentVideoCapability().then((cap) => {
      if (cancelled) return
      setCanExportVideo(cap.canExport)
      if (cap.reason) setVideoUnavailableHint(cap.reason)
    })
    return () => { cancelled = true }
  }, [momentProp?.vibeLabel, momentProp?.themeId, momentProp?.shapeId, momentProp?.exportAtmosphereId, vibeLabel])

  useEffect(() => () => {
    videoAbortRef.current?.abort()
  }, [])

  const saveImage = useCallback(async () => {
    if (!exportMoment) return
    setExportBusy(true)
    try {
      await saveMargoMomentImage(exportMoment)
      persistExportPrefs()
      void recordCardExport({ postId: resolvedPostId, theme: cardThemeId, shape: shapeId })
      trackEvent('moment_exported', { format: 'image', shape: shapeId })
      toastMomentImageSaved()
      onExported?.()
    } catch {
      toastMomentExportFailed('image')
    } finally {
      setExportBusy(false)
    }
  }, [exportMoment, resolvedPostId, cardThemeId, shapeId, persistExportPrefs, onExported])

  const shareImage = useCallback(async () => {
    setShareBusy(true)
    try {
      if (!exportMoment) return
      const result = await shareMargoMomentImage(exportMoment)
      if (result === 'shared') {
        trackEvent('moment_shared', { format: 'image', shape: shapeId })
        toastMomentShared()
        onShared?.()
      } else {
        toastMomentShareFailed()
      }
    } finally {
      setShareBusy(false)
    }
  }, [exportMoment, onShared, shapeId])

  const prepareVideo = useCallback(async () => {
    if (!exportMoment || !canExportVideo || !canClipExport) return null
    videoAbortRef.current?.abort()
    const ac = new AbortController()
    videoAbortRef.current = ac
    setVideoProgress('Creating your Moment…')
    try {
      const out = await prepareMargoMomentVideoShare(exportMoment, setVideoProgress, ac.signal)
      if (!out) {
        toastMomentExportFailed('video')
        return null
      }
      return out
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        toastMomentExportFailed('video', (err as Error)?.message)
      }
      return null
    } finally {
      setVideoProgress(null)
      if (videoAbortRef.current === ac) videoAbortRef.current = null
    }
  }, [exportMoment, canExportVideo, canClipExport])

  const saveVideo = useCallback(async () => {
    setExportBusy(true)
    try {
      const out = await prepareVideo()
      if (!out) return
      setMediaReadySheet({
        mode: 'save',
        file: out.file,
        previewUrl: out.previewUrl,
        silent: hasVisualLoopExport,
      })
    } finally {
      setExportBusy(false)
    }
  }, [prepareVideo, hasVisualLoopExport])

  const shareVideo = useCallback(async () => {
    setShareBusy(true)
    try {
      const out = await prepareVideo()
      if (!out) return
      setMediaReadySheet({
        mode: 'share',
        file: out.file,
        previewUrl: out.previewUrl,
        silent: hasVisualLoopExport,
      })
    } finally {
      setShareBusy(false)
    }
  }, [prepareVideo])

  const confirmMediaReady = useCallback(async () => {
    if (!mediaReadySheet) return
    const { mode, file } = mediaReadySheet
    if (mode === 'save') {
      setExportBusy(true)
      try {
        const result = await triggerFileDownload(file)
        if (result !== 'failed') {
          persistExportPrefs()
          trackEvent('moment_exported', { format: 'video', shape: shapeId })
          toastMomentVideoSaved(result)
          setMediaReadySheet(null)
          onExported?.()
        } else {
          toastMomentExportFailed('video')
        }
      } finally {
        setExportBusy(false)
      }
      return
    }
    setShareBusy(true)
    try {
      const result = await sharePreparedMomentVideo(file)
      if (result === 'shared') {
        trackEvent('moment_shared', { format: 'video', shape: shapeId })
        toastMomentShared()
        setMediaReadySheet(null)
        onShared?.()
      } else if (result !== 'cancelled') {
        toastMomentShareFailed()
      }
    } finally {
      setShareBusy(false)
    }
  }, [mediaReadySheet, onExported, onShared, persistExportPrefs, shapeId])

  const [promoteBusy, setPromoteBusy] = useState(false)
  const [storyBusy, setStoryBusy] = useState(false)
  const addToStory = useCallback(async () => {
    if (!resolvedPostId) return
    persistExportPrefs()
    setStoryBusy(true)
    try {
      const result = await createStoryFromPost(resolvedPostId)
      if (!result.ok) throw new Error(result.error || 'Could not add to Story')
      toast.success(result.alreadyActive ? 'Already on your Story' : 'Added to your Story — 24 hours')
      onExported?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add to Story')
    } finally {
      setStoryBusy(false)
    }
  }, [resolvedPostId, persistExportPrefs, onExported])

  const promoteToPlatforms = useCallback(async (
    platforms: PromotePlatform[],
    confirmRepublish: boolean,
  ) => {
    if (!resolvedPostId || !enablePromote || platforms.length === 0) return
    persistExportPrefs()
    setPromoteBusy(true)
    try {
      const res = await fetch('/api/promote/queue', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId: resolvedPostId,
          platforms,
          confirmRepublish,
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || 'Could not queue Moment')
      const suffix = body.initialStatus === 'approved' ? `?autopublish=${body.queueId}` : ''
      router.push(`/studio/promote${suffix}`)
    } catch (err) {
      toastMomentExportFailed('video', err instanceof Error ? err.message : undefined)
    } finally {
      setPromoteBusy(false)
    }
  }, [resolvedPostId, enablePromote, persistExportPrefs, router])

  const saveItems: MomentActionMenuItem[] = buildMomentExportActionItems({
    onExportImage: saveImage,
    hasPlayableSnippet: hasSnippet,
    hasVisualLoopExport,
    canExportVideo,
    videoUnavailableHint,
    onExportVideo: () => { void saveVideo() },
  })

  const shareItems: MomentActionMenuItem[] = buildMomentShareActionItems({
    canShareImage: canShareImg,
    canShareVideo: canShareVid && canExportVideo && canClipExport,
    onShareImage: () => { void shareImage() },
    onShareVideo: () => { void shareVideo() },
  })

  const isModal = layout === 'modal'
  const gap = isModal ? '12px' : (compact ? '10px' : '12px')
  const modalMenuZIndex = 230
  const modalMenuScrimZIndex = 210

  const cardSection = (
    <>
      {previewLine ? (
        <>
          {isMulti && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <button
                type="button"
                aria-label="Previous line"
                onClick={() => setLineIndex((i) => (i - 1 + momentLines.length) % momentLines.length)}
                style={navBtnStyle}
              >
                <span style={{ display: 'flex', transform: 'rotate(180deg)' }}>
                  <ChevronRightIcon size={14} color="var(--text-secondary)" />
                </span>
              </button>
              <span style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Line {lineIndex + 1} of {momentLines.length}
              </span>
              <button
                type="button"
                aria-label="Next line"
                onClick={() => setLineIndex((i) => (i + 1) % momentLines.length)}
                style={navBtnStyle}
              >
                <ChevronRightIcon size={14} color="var(--text-secondary)" />
              </button>
            </div>
          )}
          <MomentExportPreviewFrame shapeId={shapeId}>
          <StageMomentCard
            lyric={previewLine.lyric}
            songTitle={previewLine.songTitle}
            artistName={previewLine.artistName}
            artwork={previewLine.artworkUrl}
            vibeLabel={exportVibeLabel}
            cardThemeId={cardThemeId}
            atmosphereId={exportAtmosphereId}
            shapeId={shapeId}
            hideVibeChrome
            effectOwnsFill
            canPlay={canPlayInline}
            playing={playing}
            buffering={buffering}
            onPlay={startPreviewPlayback}
          />
          </MomentExportPreviewFrame>
          {layout !== 'modal' ? (
            <MomentVibeRow
              key={`vibe-${shapeId}`}
              vibeLabel={exportVibeLabel}
              vibeOptions={MOMENT_VIBE_PICKER_OPTIONS}
              onVibeSelect={setExportVibeLabel}
            />
          ) : null}
          <MomentExportCustomizeBar
            cardThemeId={cardThemeId}
            onThemeChange={setCardThemeId}
            exportAtmosphereId={exportAtmosphereId}
            onExportAtmosphereChange={setExportAtmosphereId}
            shapeId={shapeId}
            onShapeChange={setShapeId}
            hideShapeFooterHint={isModal}
          />
        </>
      ) : null}
    </>
  )

  const outreachSection = (!!resolvedPostId || enablePromote) ? (
    <MomentOutreachActions
      showStory={!!resolvedPostId}
      storyBusy={storyBusy || exportBusy || shareBusy}
      onAddToStory={() => { void addToStory() }}
      showPromote={enablePromote}
      promoteBusy={promoteBusy}
      postId={resolvedPostId || ''}
      shapeId={shapeId}
      onPromote={(platforms, confirmRepublish) => {
        void promoteToPlatforms(platforms, confirmRepublish)
      }}
    />
  ) : null

  const actionRow = (
    <div style={{ position: 'relative', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{
        display: 'flex',
        flexDirection: 'row',
        flexWrap: 'nowrap',
        gap: '8px',
        alignItems: 'flex-start',
        width: '100%',
      }}>
        <MomentActionMenu
          label="Export"
          items={saveItems}
          variant="primary"
          busy={exportBusy}
          busyLabel={videoProgress}
          open={openMenu === 'save'}
          onOpenChange={(next) => setOpenMenu(next ? 'save' : null)}
          menuZIndex={isModal ? modalMenuZIndex : undefined}
        />
        <MomentActionMenu
          label="Share"
          items={shareItems.length > 0 ? shareItems : [{ id: 'none', label: 'Not available', disabled: true, onClick: () => {} }]}
          variant="secondary"
          busy={shareBusy}
          busyLabel={videoProgress}
          disabled={shareItems.length === 0}
          open={openMenu === 'share'}
          onOpenChange={(next) => {
            if (next) onShareMenuOpen?.()
            setOpenMenu(next ? 'share' : null)
          }}
          menuZIndex={isModal ? modalMenuZIndex : undefined}
        />
      </div>
      {outreachSection}
    </div>
  )

  const progressBanner = videoProgress ? (
    <p
      role="status"
      aria-live="polite"
      style={{
        margin: 0,
        fontFamily: 'var(--font-lora), serif',
        fontSize: '0.75rem',
        fontStyle: 'normal',
        color: 'var(--text-secondary)',
        textAlign: 'center',
        lineHeight: 1.4,
      }}
    >
      {videoProgress}
    </p>
  ) : null

  const mediaReadySheetEl = (
    <MomentVideoReadySheet
      open={!!mediaReadySheet}
      mode={mediaReadySheet?.mode ?? 'save'}
      previewUrl={mediaReadySheet?.previewUrl ?? null}
      filename={mediaReadySheet?.file.name ?? 'MARGO_Moment.mp4'}
      silent={mediaReadySheet?.silent}
      busy={mediaReadySheet?.mode === 'save' ? exportBusy : shareBusy}
      onPrimary={() => { void confirmMediaReady() }}
      onClose={() => setMediaReadySheet(null)}
    />
  )

  if (isModal && previewLine && exportMoment) {
    const landingVideoSilent = !hasSnippet && exportAtmosphereId !== 'still'
    return (
      <>
        {mediaReadySheetEl}
        {cardStudioExport.videoReadySheet}
        <div
          style={{
            height: '100%',
            minHeight: 0,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            padding: '8px 12px calc(24px + env(safe-area-inset-bottom, 0px))',
          }}
        >
          {isMulti ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: gap }}>
              <button
                type="button"
                aria-label="Previous line"
                onClick={() => setLineIndex((i) => (i - 1 + momentLines.length) % momentLines.length)}
                style={navBtnStyle}
              >
                <span style={{ display: 'flex', transform: 'rotate(180deg)' }}>
                  <ChevronRightIcon size={14} color="var(--text-secondary)" />
                </span>
              </button>
              <span style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Line {lineIndex + 1} of {momentLines.length}
              </span>
              <button
                type="button"
                aria-label="Next line"
                onClick={() => setLineIndex((i) => (i + 1) % momentLines.length)}
                style={navBtnStyle}
              >
                <ChevronRightIcon size={14} color="var(--text-secondary)" />
              </button>
            </div>
          ) : null}
          <MomentStudioScreen
            layout="calm"
            composerMode="card"
            songRow={null}
            onBack={onDismiss}
            lyric=""
            onLyricChange={() => {}}
            lyricReadOnly
            cardThemeId={cardThemeId}
            onThemeChange={setCardThemeId}
            exportAtmosphereId={exportAtmosphereId}
            onExportAtmosphereChange={setExportAtmosphereId}
            shapeId={shapeId}
            onShapeChange={setShapeId}
            vibeLabel={exportVibeLabel}
            vibeOptions={MOMENT_VIBE_PICKER_OPTIONS}
            onVibeSelect={setExportVibeLabel}
            previewLyric={previewLine.lyric}
            previewSongTitle={previewLine.songTitle}
            previewArtistName={previewLine.artistName}
            previewArtwork={previewLine.artworkUrl ?? null}
            canPlay={canPlayInline}
            playing={playing}
            buffering={buffering}
            onPlay={startPreviewPlayback}
            listenUrl={listen && !canPlayInline ? listen.externalUrl : null}
            exportItems={[]}
            shareItems={[]}
            calmToolbar={{
              endAction: 'story',
              onStory: () => { void addToStory() },
              shareContext: 'card',
              onCardShareImage: () => { void shareImage() },
              onCardShareSend: () => { void shareImage() },
              onCardShareStory: () => { void addToStory() },
              onDownloadImage: async () => { await saveImage() },
              onDownloadVideo: cardStudioExport.videoEnabled
                ? async () => { await cardStudioExport.onSaveVideo() }
                : undefined,
              downloadUsePopover: !cardThirdPartyStill,
              videoExportEnabled: cardStudioExport.videoEnabled,
              exportBusy: exportBusy || cardStudioExport.saving,
              videoProgress,
              videoSilentLabel: landingVideoSilent,
              onShareNative: async () => {
                await shareImage()
                return 'shared' as const
              },
              onCopyLink: () => {},
            }}
          />
          {progressBanner}
        </div>
      </>
    )
  }

  return (
    <>
      {mediaReadySheetEl}
      <div style={{ display: 'flex', flexDirection: 'column', gap }}>
      {cardSection}
      {progressBanner}
      {actionRow}
      </div>
    </>
  )
}

const navBtnStyle: React.CSSProperties = {
  width: '32px',
  height: '32px',
  borderRadius: '50%',
  flexShrink: 0,
  background: 'rgba(255,255,255,0.05)',
  border: '1px solid var(--border-hi)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
}
