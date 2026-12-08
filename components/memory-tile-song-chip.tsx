'use client'

import { PlayPauseIcon } from '@/components/play-pause-icon'
import { compactArtworkUrl } from '@/lib/compact-artwork-url'
import { playFull } from '@/lib/audio-engine'
import type { MemoryPublic } from '@/lib/memory/types'
import { toast } from 'sonner'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function memoryPlayableSong(memory: MemoryPublic) {
  return memory.songs.find((s) => s.songId && s.audioUrl && !s.isLyricOnly) ?? null
}

export function MemoryTileSongChip({
  memory,
  onClick,
}: {
  memory: MemoryPublic
  onClick?: (e: React.MouseEvent) => void
}) {
  const song = memoryPlayableSong(memory)
  if (!song?.songId || !song.audioUrl) return null

  const play = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    onClick?.(e)
    void playFull({
      songId: song.songId!,
      audioUrl: song.audioUrl!,
      title: song.songTitle,
      artist: song.artistName,
      artwork: song.artworkUrl,
      autoplay: true,
      source: 'feed-tier1',
    })
  }

  return (
    <button
      type="button"
      className="margo-memory-tile-song-chip"
      aria-label={`Play ${song.songTitle}`}
      onClick={play}
      style={{ fontFamily: font }}
    >
      {song.artworkUrl ? (
        <img src={compactArtworkUrl(song.artworkUrl, 48)} alt="" width={20} height={20} className="margo-memory-tile-song-chip__art" />
      ) : (
        <span className="margo-memory-tile-song-chip__art margo-memory-tile-song-chip__art--empty" />
      )}
      <span className="margo-memory-tile-song-chip__label">
        {song.songTitle}
      </span>
      <PlayPauseIcon playing={false} size={12} color="var(--gold)" />
    </button>
  )
}

export function MemoryDetailSongPlayer({ memory }: { memory: MemoryPublic }) {
  const song = memoryPlayableSong(memory)
  if (!song?.songId || !song.audioUrl) {
    if (memory.songs.length > 0) {
      return (
        <p className="margo-memory-detail-song margo-memory-detail-song--muted" style={{ fontFamily: font }}>
          {memory.songs[0].songTitle} · {memory.songs[0].artistName}
        </p>
      )
    }
    return null
  }

  const play = () => {
    void playFull({
      songId: song.songId!,
      audioUrl: song.audioUrl!,
      title: song.songTitle,
      artist: song.artistName,
      artwork: song.artworkUrl,
      autoplay: true,
      source: 'feed-tier1',
    })
  }

  return (
    <div className="margo-memory-detail-song">
      {song.artworkUrl ? (
        <img src={compactArtworkUrl(song.artworkUrl, 120)} alt="" width={44} height={44} className="margo-memory-detail-song__art" />
      ) : (
        <span className="margo-memory-detail-song__art margo-memory-detail-song__art--empty" />
      )}
      <div className="margo-memory-detail-song__meta">
        <p className="margo-memory-detail-song__title" style={{ fontFamily: font }}>{song.songTitle}</p>
        <p className="margo-memory-detail-song__artist" style={{ fontFamily: font }}>{song.artistName}</p>
      </div>
      <button type="button" className="margo-memory-detail-song__play" aria-label="Play song" onClick={play}>
        <PlayPauseIcon playing={false} size={18} color="var(--gold)" />
      </button>
    </div>
  )
}