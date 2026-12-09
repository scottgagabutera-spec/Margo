'use client'

import { PlayPauseIcon } from '@/components/play-pause-icon'
import { MemoryIconPlay } from '@/components/memory-ui-icons'
import { PlayingEqualizerBars } from '@/components/playing-equalizer-bars'
import { compactArtworkUrl } from '@/lib/compact-artwork-url'
import { playFull, togglePlayPause } from '@/lib/audio-engine'
import { useIsBuffering, useIsPlaying } from '@/hooks/useAudioEngine'
import type { MemoryPublic } from '@/lib/memory/types'
import {
  memoryPrimarySong,
  memorySongExternalListenUrl,
  memorySongListenLabel,
  memorySongPlayableCatalog,
} from '@/lib/memory/memory-song-display'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

function CatalogSongChip({
  memory,
  song,
  tileOverlay,
}: {
  memory: MemoryPublic
  song: NonNullable<ReturnType<typeof memoryPrimarySong>>
  tileOverlay?: boolean
}) {
  const songId = song.songId!
  const playing = useIsPlaying(songId)
  const buffering = useIsBuffering(songId)

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (playing) {
      togglePlayPause()
      return
    }
    void playFull({
      songId,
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
      className={`margo-memory-tile-song-chip margo-memory-tile-song-chip--play${tileOverlay ? ' margo-memory-tile-song-chip--tile-story' : ''}`}
      aria-label={playing ? `Pause ${song.songTitle}` : `Play ${song.songTitle}`}
      onClick={toggle}
      style={{ fontFamily: font }}
    >
      {!tileOverlay && song.artworkUrl ? (
        <img src={compactArtworkUrl(song.artworkUrl, 48)} alt="" width={20} height={20} className="margo-memory-tile-song-chip__art" />
      ) : !tileOverlay ? (
        <span className="margo-memory-tile-song-chip__art margo-memory-tile-song-chip__art--empty" />
      ) : null}
      <span className="margo-memory-tile-song-chip__label">{song.songTitle}</span>
      <span className="margo-memory-tile-song-chip__transport">
        {playing && !tileOverlay ? <PlayingEqualizerBars size={10} /> : null}
        {tileOverlay ? (
          <MemoryIconPlay size={14} />
        ) : (
          <PlayPauseIcon playing={playing} buffering={buffering} size={12} color="var(--gold)" />
        )}
      </span>
    </button>
  )
}

function ExternalListenChip({ song, href }: { song: NonNullable<ReturnType<typeof memoryPrimarySong>>; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="margo-memory-tile-song-chip margo-memory-tile-song-chip--link"
      aria-label={memorySongListenLabel(href)}
      onClick={(e) => e.stopPropagation()}
      style={{ fontFamily: font }}
    >
      <span className="margo-memory-tile-song-chip__label">
        {memorySongListenLabel(href)}
        <span className="margo-memory-tile-song-chip__song-name">{song.songTitle}</span>
      </span>
      <span className="margo-memory-tile-song-chip__arrow" aria-hidden>
        →
      </span>
    </a>
  )
}

function StaticSongMeta({ song }: { song: NonNullable<ReturnType<typeof memoryPrimarySong>> }) {
  return (
    <span className="margo-memory-tile-song-chip margo-memory-tile-song-chip--static" style={{ fontFamily: font }}>
      <span className="margo-memory-tile-song-chip__label">
        {song.songTitle}
        <span className="margo-memory-tile-song-chip__artist">{song.artistName}</span>
      </span>
    </span>
  )
}

export function MemoryTileSongChip({ memory, tileOverlay }: { memory: MemoryPublic; tileOverlay?: boolean }) {
  const song = memoryPrimarySong(memory)
  if (!song) return null
  if (tileOverlay && memorySongPlayableCatalog(song)) {
    return <CatalogSongChip memory={memory} song={song} tileOverlay />
  }
  if (memorySongPlayableCatalog(song)) {
    return <CatalogSongChip memory={memory} song={song} />
  }
  const ext = memorySongExternalListenUrl(song)
  if (ext) return <ExternalListenChip song={song} href={ext} />
  return <StaticSongMeta song={song} />
}

export function MemoryDetailSongPlayer({ memory }: { memory: MemoryPublic }) {
  const song = memoryPrimarySong(memory)
  if (!song) return null

  if (memorySongPlayableCatalog(song)) {
    return <DetailCatalogPlayer song={song} />
  }

  const ext = memorySongExternalListenUrl(song)
  if (ext) {
    return (
      <a
        href={ext}
        target="_blank"
        rel="noopener noreferrer"
        className="margo-memory-detail-song margo-memory-detail-song--link"
        style={{ fontFamily: font }}
      >
        <span className="margo-memory-detail-song__meta">
          <p className="margo-memory-detail-song__title">{memorySongListenLabel(ext)}</p>
          <p className="margo-memory-detail-song__artist">
            {song.songTitle} · {song.artistName}
          </p>
        </span>
        <span className="margo-memory-detail-song__arrow" aria-hidden>
          →
        </span>
      </a>
    )
  }

  return (
    <p className="margo-memory-detail-song margo-memory-detail-song--muted" style={{ fontFamily: font }}>
      {song.songTitle} · {song.artistName}
    </p>
  )
}

function DetailCatalogPlayer({ song }: { song: NonNullable<ReturnType<typeof memoryPrimarySong>> }) {
  const songId = song.songId!
  const playing = useIsPlaying(songId)
  const buffering = useIsBuffering(songId)

  const toggle = () => {
    if (playing) {
      togglePlayPause()
      return
    }
    void playFull({
      songId,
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
      <button type="button" className="margo-memory-detail-song__play" aria-label={playing ? 'Pause' : 'Play song'} onClick={toggle}>
        {playing ? <PlayingEqualizerBars size={14} /> : null}
        <PlayPauseIcon playing={playing} buffering={buffering} size={18} color="var(--gold)" />
      </button>
    </div>
  )
}