'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MemoryIconMaximize,
  MemoryIconPause,
  MemoryIconPlay,
  MemoryIconVolume,
} from '@/components/memory-ui-icons'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export function MemoryDetailVideoPlayer({
  src,
  poster,
  durationSec,
  onQualifiedView,
}: {
  src: string
  poster?: string | null
  durationSec?: number | null
  onQualifiedView?: () => void
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const viewSent = useRef(false)
  const [muted, setMuted] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(durationSec ?? 0)
  const [controlsVisible, setControlsVisible] = useState(false)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const bumpControls = useCallback(() => {
    setControlsVisible(true)
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setControlsVisible(false), 2800)
  }, [])

  const tryPlay = useCallback(() => {
    const v = videoRef.current
    if (!v || !playing) return
    v.muted = muted
    void v.play().catch(() => setPlaying(false))
  }, [muted, playing])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    v.addEventListener('play', onPlay)
    v.addEventListener('pause', onPause)
    return () => {
      v.removeEventListener('play', onPlay)
      v.removeEventListener('pause', onPause)
    }
  }, [])

  useEffect(() => {
    tryPlay()
  }, [src, tryPlay])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const onMeta = () => setDuration(v.duration || durationSec || 0)
    const onTime = () => {
      setCurrent(v.currentTime)
      if (!viewSent.current && v.currentTime >= 3) {
        viewSent.current = true
        onQualifiedView?.()
      }
    }
    v.addEventListener('loadedmetadata', onMeta)
    v.addEventListener('timeupdate', onTime)
    return () => {
      v.removeEventListener('loadedmetadata', onMeta)
      v.removeEventListener('timeupdate', onTime)
    }
  }, [durationSec, onQualifiedView])

  const togglePlay = () => {
    const v = videoRef.current
    if (!v) return
    bumpControls()
    if (v.paused) {
      setPlaying(true)
      void v.play().catch(() => {})
    } else {
      v.pause()
      setPlaying(false)
    }
  }

  const toggleMute = () => {
    const v = videoRef.current
    if (!v) return
    bumpControls()
    const next = !muted
    setMuted(next)
    v.muted = next
  }

  const seekTo = (ratio: number) => {
    const v = videoRef.current
    if (!v || !duration) return
    v.currentTime = Math.max(0, Math.min(duration, ratio * duration))
    bumpControls()
  }

  const enterFullscreen = async () => {
    bumpControls()
    const root = rootRef.current
    const v = videoRef.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void }
    if (!root || !v) return
    try {
      if (v.webkitEnterFullscreen) {
        v.webkitEnterFullscreen()
        return
      }
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else if (root.requestFullscreen) {
        await root.requestFullscreen()
      }
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = rootRef.current
      if (!root) return
      if (!root.contains(document.activeElement) && document.activeElement !== document.body) {
        const focused = document.activeElement
        if (focused && !root.contains(focused)) return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const tag = (e.target as HTMLElement)?.closest?.('.margo-memory-detail-player')
      if (!tag && document.activeElement !== document.body) return

      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute()
      } else if (e.key === 'f' || e.key === 'F') {
        void enterFullscreen()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const progress = duration > 0 ? Math.min(1, current / duration) : 0

  return (
    <div
      ref={rootRef}
      className={`margo-memory-detail-player${controlsVisible ? ' margo-memory-detail-player--controls-visible' : ''}`}
      onMouseMove={bumpControls}
      onFocus={bumpControls}
      tabIndex={0}
    >
      <video
        ref={videoRef}
        className="margo-memory-detail-player__video"
        src={src}
        poster={poster ?? undefined}
        playsInline
        muted={muted}
        preload="metadata"
        onClick={togglePlay}
      />
      <button
        type="button"
        className="margo-memory-detail-player__fs-top"
        aria-label="Fullscreen"
        onClick={() => void enterFullscreen()}
      >
        <MemoryIconMaximize size={18} />
      </button>
      <div className={`margo-memory-detail-player__vc${controlsVisible ? ' margo-memory-detail-player__vc--show' : ''}`}>
        <button
          type="button"
          className="margo-memory-detail-player__scrub"
          aria-label="Seek"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            const ratio = (e.clientX - rect.left) / rect.width
            seekTo(ratio)
          }}
        >
          <span className="margo-memory-detail-player__scrub-fill" style={{ width: `${progress * 100}%` }} />
          <span className="margo-memory-detail-player__scrub-knob" style={{ left: `${progress * 100}%` }} />
        </button>
        <div className="margo-memory-detail-player__vr" style={{ fontFamily: font }}>
          <button type="button" className="margo-memory-detail-player__vbtn" aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlay}>
            {playing ? <MemoryIconPause size={20} /> : <MemoryIconPlay size={20} />}
          </button>
          <span className="margo-count-nums margo-memory-detail-player__clock">
            {formatClock(current)} / {formatClock(duration)}
          </span>
          <span className="margo-memory-detail-player__vr-spacer" />
          <button type="button" className="margo-memory-detail-player__vbtn" aria-label={muted ? 'Unmute' : 'Mute'} onClick={toggleMute}>
            <MemoryIconVolume size={20} />
          </button>
          <button type="button" className="margo-memory-detail-player__vbtn" aria-label="Fullscreen" onClick={() => void enterFullscreen()}>
            <MemoryIconMaximize size={20} />
          </button>
        </div>
      </div>
    </div>
  )
}