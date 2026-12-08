'use client'

import Image from 'next/image'
import type { EchoAnswerRow } from '@/lib/echoes/types'
import { echoSongLineFromPayload } from '@/lib/echoes/song-line'
import { HeartIcon } from '@/components/heart-icon'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function EchoesAnswerGridTile({
  row,
  onOpen,
}: {
  row: EchoAnswerRow
  onOpen: () => void
}) {
  const songs = row.payload.songs
  const lead = songs[0]
  const art = lead?.artworkUrl?.trim()
  const isTextOnly = !art && songs.length === 0
  const quote = row.songLine || '…'
  const line = row.songLine || echoSongLineFromPayload(row.payload)

  return (
    <button
      type="button"
      className={`margo-echoes-answer-tile margo-mix-press${isTextOnly ? ' margo-echoes-answer-tile--text' : ''}`}
      onClick={onOpen}
      aria-label={`Answer from ${row.displayName}`}
    >
      {!isTextOnly && art ? (
        <div className="margo-echoes-answer-tile__media">
          <Image src={art} alt="" fill sizes="(max-width: 639px) 50vw, 240px" className="margo-echoes-answer-tile__img" />
        </div>
      ) : null}
      <div className="margo-echoes-answer-tile__body">
        {isTextOnly ? (
          <p className="margo-echoes-answer-tile__quote" style={{ fontFamily: font }}>
            {quote}
          </p>
        ) : (
          <>
            <p className="margo-echoes-answer-tile__title" style={{ fontFamily: font }}>
              {lead?.songTitle || line}
            </p>
            {lead?.artistName ? (
              <p className="margo-echoes-answer-tile__artist" style={{ fontFamily: font }}>
                {lead.artistName}
              </p>
            ) : null}
          </>
        )}
        <AnswerTileFooter row={row} />
      </div>
    </button>
  )
}

function AnswerTileFooter({ row }: { row: EchoAnswerRow }) {
  return (
    <p className="margo-echoes-answer-tile__foot" style={{ fontFamily: font }}>
      <span className="margo-echoes-answer-tile__handle">@{row.username}</span>
      <span className="margo-echoes-answer-tile__like" aria-hidden>
        <HeartIcon filled={false} size={14} color="var(--text-muted)" />
      </span>
    </p>
  )
}