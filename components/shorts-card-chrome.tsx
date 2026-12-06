'use client'

import type { ReactNode } from 'react'
import {
  ShortsCenterPauseIcon,
  ShortsCenterPlayIcon,
  ShortsMuteIcon,
} from '@/components/feed-shorts-chrome-icons'

type Props = {
  settled: boolean
  soundOn: boolean
  showSignup: boolean
  showCenterPlay: boolean
  showDesktopFooterPlay?: boolean
  showTapFlash: 'play' | 'pause' | null
  reduceMotion: boolean
  onTapVideo: () => void
  onToggleMute: () => void
  onCenterPlay: () => void
  onSignup: () => void
  children?: ReactNode
}

/** Feed-only overlays: tap, mute (Promote parity), optional sign-up pill. */
export function ShortsCardChrome({
  settled,
  soundOn,
  showSignup,
  showCenterPlay,
  showDesktopFooterPlay = false,
  showTapFlash,
  reduceMotion,
  onTapVideo,
  onToggleMute,
  onCenterPlay,
  onSignup,
  children,
}: Props) {
  if (!settled) return null

  return (
    <>
      {children}
      <button
        type="button"
        className="margo-shorts-card-chrome__tap"
        aria-label="Toggle Short playback"
        onClick={onTapVideo}
      />
      {showTapFlash && !reduceMotion ? (
        <span className="margo-shorts-card-chrome__tap-flash" aria-hidden>
          {showTapFlash === 'pause' ? <ShortsCenterPauseIcon size={44} /> : <ShortsCenterPlayIcon size={44} />}
        </span>
      ) : null}
      {showSignup ? (
        <button
          type="button"
          className="margo-shorts-card-chrome__signup"
          aria-label="Sign up to play Shorts"
          onClick={(e) => {
            e.stopPropagation()
            onSignup()
          }}
        >
          Sign up
        </button>
      ) : null}
      <button
        type="button"
        className="margo-shorts-card-chrome__mute"
        aria-label={soundOn ? 'Mute Short audio' : 'Unmute Short audio'}
        aria-pressed={soundOn}
        onClick={(e) => {
          e.stopPropagation()
          onToggleMute()
        }}
      >
        <ShortsMuteIcon muted={!soundOn} color="var(--gold)" />
      </button>
      {showCenterPlay ? (
        <button
          type="button"
          className="margo-shorts-card-chrome__center-play"
          aria-label="Play Short"
          onClick={(e) => {
            e.stopPropagation()
            onCenterPlay()
          }}
        >
          <ShortsCenterPlayIcon />
        </button>
      ) : null}
      {showDesktopFooterPlay ? (
        <button
          type="button"
          className="margo-shorts-card-chrome__footer-play"
          aria-label="Play Short"
          onClick={(e) => {
            e.stopPropagation()
            onCenterPlay()
          }}
        >
          <ShortsCenterPlayIcon />
        </button>
      ) : null}
    </>
  )
}