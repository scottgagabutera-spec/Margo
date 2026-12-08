'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import type { EchoAnswerRow } from '@/lib/echoes/types'
import { echoPrimarySong } from '@/lib/echoes/answer-song-display'
import { navigateEchoAnswerSong } from '@/lib/echoes/navigate-answer-song'
import { HeartIcon } from '@/components/heart-icon'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function EchoesAnswerGridTile({
  row,
  onOpen,
}: {
  row: EchoAnswerRow
  setId: string
  onOpen: () => void
}) {
  const router = useRouter()
  const lead = echoPrimarySong(row.payload)
  const art = lead?.artworkUrl?.trim()
  const isTextOnly = !art && (row.payload.songs?.length ?? 0) === 0
  const quote = row.songLine || '…'

  const onSongTap = (event: React.MouseEvent) => {
    event.stopPropagation()
    if (!lead) return
    navigateEchoAnswerSong(router, lead, 'lyrics')
  }

  return (
    <button
      type="button"
      className={`margo-echoes-answer-tile margo-mix-press${isTextOnly ? ' margo-echoes-answer-tile--text' : ''}`}
      onClick={onOpen}
      aria-label={`Answer from ${row.displayName}`}
    >
      {!isTextOnly && art ? (
        <div className="margo-echoes-answer-tile__media" role="presentation" onClick={onSongTap}>
          <Image src={art} alt="" fill sizes="(max-width: 639px) 50vw, 240px" className="margo-echoes-answer-tile__img" />
        </div>
      ) : null}
      <div className="margo-echoes-answer-tile__body">
        {isTextOnly ? (
          <p className="margo-echoes-answer-tile__quote" style={{ fontFamily: font }}>
            {quote}
          </p>
        ) : (
          <p style={{ margin: 0 }} onClick={onSongTap}>
            <span className="margo-echoes-answer-tile__title" style={{ fontFamily: font, display: 'block' }}>
              {lead?.songTitle || row.songLine}
            </span>
            {lead?.artistName ? (
              <span className="margo-echoes-answer-tile__artist" style={{ fontFamily: font, display: 'block' }}>
                {lead.artistName}
              </span>
            ) : null}
          </p>
        )}
        <p className="margo-echoes-answer-tile__foot" style={{ fontFamily: font }}>
          <span className="margo-echoes-answer-tile__handle">@{row.username}</span>
          <span className="margo-echoes-answer-tile__like" aria-hidden>
            <HeartIcon filled={false} size={14} color="var(--text-muted)" />
          </span>
        </p>
      </div>
    </button>
  )
}