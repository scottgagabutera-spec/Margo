'use client'

import type { CSSProperties } from 'react'

/** Shared song title (white) + artist (gold) typography. */
export function MargoSongLine({
  title,
  artist,
  layout = 'inline',
  style,
}: {
  title: string
  artist?: string | null
  /** inline: "Title · Artist" — stack: two lines */
  layout?: 'inline' | 'stack'
  style?: CSSProperties
}) {
  if (layout === 'stack') {
    return (
      <span className="margo-song-line margo-song-line--stack" style={style}>
        <span className="margo-song-row__title margo-song-line__title">{title}</span>
        {artist?.trim() ? (
          <span className="margo-song-row__artist margo-song-line__artist">{artist}</span>
        ) : null}
      </span>
    )
  }
  return (
    <span className="margo-song-line margo-song-line--inline" style={style}>
      <span className="margo-song-row__title margo-song-line__title">{title}</span>
      {artist?.trim() ? (
        <>
          <span className="margo-song-line__sep" aria-hidden> · </span>
          <span className="margo-song-row__artist margo-song-line__artist">{artist}</span>
        </>
      ) : null}
    </span>
  )
}