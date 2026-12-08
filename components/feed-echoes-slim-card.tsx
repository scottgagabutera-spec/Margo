'use client'

import type { MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import { PlusIcon } from '@/components/icons'
import { MargoAvatar } from '@/components/margo-avatar'
import type { EchoFeedBlockSnapshot } from '@/lib/echoes/types'
import { formatAnswerCountShort } from '@/lib/echoes/set-list'
import { openFeedEchoesAnswer, openFeedEchoesSet } from '@/lib/feed-mix-nav'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { useTapAck } from '@/hooks/use-tap-ack'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT

export function FeedEchoesSlimCard({
  block,
  signedIn,
}: {
  block: EchoFeedBlockSnapshot
  signedIn: boolean
}) {
  const router = useRouter()
  const { requireAuth } = useAuthGate()
  const { ack, isAcked } = useTapAck()

  const avatars =
    block.avatarUrls.length > 0
      ? block.avatarUrls
      : block.preview.map((p) => p.avatarUrl).filter((u): u is string => !!u)

  const openQuestion = () => {
    openFeedEchoesSet(router, block.setId)
  }

  const openAnswer = (event: MouseEvent) => {
    event.stopPropagation()
    if (!signedIn) {
      requireAuth()
      return
    }
    openFeedEchoesAnswer(router, block.questionId, block.setId)
  }

  return (
    <article className="margo-feed-echoes-slim" data-feed-exit="echoes-slim">
      <button
        type="button"
        className="margo-feed-echoes-slim__main margo-mix-press"
        data-margo-acked={isAcked('main') ? 1 : undefined}
        onPointerDown={() => ack('main')}
        onClick={openQuestion}
      >
        <p className="margo-feed-echoes-slim__label" style={{ fontFamily: font }}>
          Echoes
        </p>
        <p className="margo-feed-echoes-slim__question" style={{ fontFamily: font }}>
          {block.title || 'What are you listening to?'}
        </p>
        <div className="margo-feed-echoes-slim__proof">
          <span className="margo-feed-echoes-slim__avatars" aria-hidden>
            {avatars.slice(0, 3).map((url, i) => (
              <MargoAvatar key={`${url}-${i}`} size="xs" imageUrl={url} displayName="Member" />
            ))}
          </span>
          <span className="margo-feed-echoes-slim__count" style={{ fontFamily: font }}>
            {formatAnswerCountShort(block.answerCount)} answered
          </span>
        </div>
      </button>
      <button
        type="button"
        className="margo-feed-echoes-slim__plus margo-mix-press"
        aria-label={signedIn ? 'Add your answer' : 'Sign in to answer'}
        data-margo-acked={isAcked('plus') ? 1 : undefined}
        onPointerDown={() => ack('plus')}
        onClick={openAnswer}
      >
        <PlusIcon size={22} color="var(--bg)" />
      </button>
    </article>
  )
}