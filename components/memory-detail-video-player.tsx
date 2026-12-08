'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { PlayPauseIcon } from '@/components/play-pause-icon'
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
  const videoRef = useRef<HTMLVideoElement>(null)
  const viewSent = useRef(false)
  const [muted, setMuted] = useState(true)
  const [playing, setPlaying] = useState(true)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(durationSec ?? 0)

  const tryPlay = useCallback(() => {
    const v = videoRef.current
    if (!v || !playing) return
    v.muted = muted
    void v.play().catch(() => setPlaying(false))
  }, [muted, playing])

  useEffect(() => {
    tryPlay()
  }, [src, tryPlay])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          v.pause()
          return
        }
        if (playing) tryPlay()
      },
      { threshold: 0.35 },
    )
    io.observe(v)
    return () => io.disconnect()
  }, [playing, tryPlay])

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
    if (v.paused) {
      setPlaying(true)
      void v.play().catch(() => {})
    } else {
      v.pause()
      setPlaying(false)
    }
  }

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation()
    const v = videoRef.current
    if (!v) return
    const next = !muted
    setMuted(next)
    v.muted = next
    if (next === false && playing) void v.play().catch(() => {})
  }

  const progress = duration > 0 ? Math.min(1, current / duration) : 0

  return (
    <div className="margo-memory-detail-player" onClick={togglePlay} role="presentation">
      <video
        ref={videoRef}
        className="margo-memory-detail-player__video"
        src={src}
        poster={poster ?? undefined}
        playsInline
        muted={muted}
        preload="metadata"
        controlsList="nodownload"
        disablePictureInPicture
      />
      <button
        type="button"
        className="margo-memory-detail-player__mute"
        onClick={toggleMute}
        aria-label={muted ? 'Unmute' : 'Mute'}
        style={{ fontFamily: font }}
      >
        {muted ? 'Tap to unmute' : 'Muted'}
      </button>
      <p className="margo-memory-detail-player__time margo-memory-detail-player__time--left" style={{ fontFamily: font }}>
        {formatClock(current)}
      </p>
      <p className="margo-memory-detail-player__time margo-memory-detail-player__time--right" style={{ fontFamily: font }}>
        {formatClock(duration)}
      </p>
      <PlayerCenterPause playing={playing} />
      <PlayerProgressBar progress={progress} />
    </div>
  )
}

function PlayerCenterPause({ playing }: { playing: boolean }) {
  return (
    <span className="margo-memory-detail-player__center" aria-hidden>
      {!playing ? <PlayPauseIcon playing={false} size={36} color="#fff" /> : null}
    </span>
  )
}

function PlayerProgressBar({ progress }: { progress: number }) {
  return (
    <div className="margo-memory-detail-player__progress" aria-hidden>
      <span className="margo-memory-detail-player__progress-fill" style={{ width: `${progress * 100}%` }} />
    </div>
  )
}