'use client'

import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRightIcon } from '@/components/icons'
import { EchoesSongStrip } from '@/components/echoes-song-strip'
import { MargoAvatar } from '@/components/margo-avatar'
import type { EchoSongPayload } from '@/lib/echoes/types'
import { openFeedEchoesSet } from '@/lib/feed-mix-nav'
import { useTapAck } from '@/hooks/use-tap-ack'
import { UI_FONT } from '@/lib/fonts'
import { AuthorMeta } from '@/components/username-tag'
import {
  type FeedEchoSetCard,
  loadFeedEchoesSets,
  readFeedEchoesSetsCache,
  FEED_ECHOES_SETS_STALE_MS,
} from '@/lib/feed-echoes-sets-client'

const font = UI_FONT

const BODY_PAD: CSSProperties = {
  paddingTop: 12,
  paddingLeft: 'var(--margo-mobile-chrome-gutter, 16px)',
  paddingRight: 'var(--margo-mobile-chrome-gutter, 16px)',
  paddingBottom: 'var(--margo-page-padding-bottom)',
}

function FeedEchoesSkeleton() {
  return (
    <main className="margo-feed-column margo-feed-echoes-tab" style={BODY_PAD}>
      <article className="margo-feed-echoes-tab__card margo-feed-echoes-tab__card--skeleton" aria-busy="true" aria-label="Loading Echoes">
        <div className="margo-feed-echoes-tab__sk-kicker" />
        <div className="margo-feed-echoes-tab__sk-title" />
        <div className="margo-feed-echoes-tab__sk-count" />
        <div className="margo-feed-echoes-tab__sk-avatars" aria-hidden>
          <span className="margo-feed-echoes-tab__sk-avatar" />
          <span className="margo-feed-echoes-tab__sk-avatar" />
          <span className="margo-feed-echoes-tab__sk-avatar" />
        </div>
        <div className="margo-feed-echoes-tab__sk-preview" />
      </article>
      <article className="margo-feed-echoes-tab__future margo-feed-echoes-tab__future--skeleton" aria-hidden>
        <div className="margo-feed-echoes-tab__sk-future-title" />
        <div className="margo-feed-echoes-tab__sk-future-line" />
      </article>
    </main>
  )
}

function FeedEchoesError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="margo-feed-column margo-feed-echoes-tab" style={BODY_PAD}>
      <p
        style={{
          fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
          fontSize: '0.8125rem',
          color: 'var(--text-muted)',
          textAlign: 'center',
          padding: '48px 16px',
        }}
      >
        Couldn&apos;t load Echoes.{' '}
        <button
          type="button"
          onClick={onRetry}
          style={{
            border: 'none',
            background: 'none',
            color: 'var(--gold)',
            font: 'inherit',
            fontWeight: 600,
            cursor: 'pointer',
            padding: 0,
          }}
        >
          Try again
        </button>
      </p>
    </main>
  )
}

export function FeedEchoesTab({ fetchEnabled = true }: { fetchEnabled?: boolean }) {
  const router = useRouter()
  const { ack, isAcked } = useTapAck()
  const [sets, setSets] = useState<FeedEchoSetCard[]>(() => readFeedEchoesSetsCache()?.sets ?? [])
  const [loading, setLoading] = useState(
    () => fetchEnabled && !readFeedEchoesSetsCache(),
  )
  const [error, setError] = useState(false)

  const retry = useCallback(() => {
    setError(false)
    setLoading(true)
    void loadFeedEchoesSets({ force: true })
      .then((next) => {
        setSets(next)
        setError(false)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!fetchEnabled) return
    let cancelled = false
    const cached = readFeedEchoesSetsCache()

    if (cached) {
      setSets(cached.sets)
      setLoading(false)
      setError(false)
      const stale = Date.now() - cached.loadedAt >= FEED_ECHOES_SETS_STALE_MS
      if (!stale) return
      void loadFeedEchoesSets({ force: true })
        .then((next) => {
          if (!cancelled) setSets(next)
        })
        .catch(() => {
          /* keep stale cache */
        })
      return () => {
        cancelled = true
      }
    }

    setLoading(true)
    void loadFeedEchoesSets()
      .then((next) => {
        if (!cancelled) {
          setSets(next)
          setError(false)
        }
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [fetchEnabled])

  const openSet = (id: string) => {
    openFeedEchoesSet(router, id)
  }

  if (loading && sets.length === 0 && !error) {
    return <FeedEchoesSkeleton />
  }
  if (error && sets.length === 0) {
    return <FeedEchoesError onRetry={retry} />
  }

  const activeSet = sets.find((s) => s.isActive)
  const countLabel = activeSet
    ? activeSet.answerCount === 1
      ? '1 answer'
      : `${activeSet.answerCount} answers`
    : ''

  return (
    <main className="margo-feed-column margo-feed-echoes-tab" style={BODY_PAD}>
      {activeSet ? (
        <article className="margo-feed-echoes-tab__card margo-mix-press">
          <button
            type="button"
            className="margo-feed-echoes-tab__card-main"
            data-margo-acked={isAcked(activeSet.id) ? 1 : undefined}
            onPointerDown={() => ack(activeSet.id)}
            onClick={() => openSet(activeSet.id)}
          >
            <p className="margo-feed-echoes-tab__kicker" style={{ fontFamily: font }}>
              Echoes
            </p>
            <p className="margo-feed-echoes-tab__title" style={{ fontFamily: font }}>
              {activeSet.title}
            </p>
            <p className="margo-feed-echoes-tab__count" style={{ fontFamily: font }}>
              {countLabel}
            </p>
            <div className="margo-feed-echoes-tab__avatars" aria-hidden>
              {activeSet.avatarUrls.slice(0, 3).map((url, i) => (
                <MargoAvatar key={`${url}-${i}`} size="sm" imageUrl={url} displayName="Member" />
              ))}
              {activeSet.answerCount > 3 ? (
                <span className="margo-feed-echoes-tab__more" style={{ fontFamily: font }}>
                  And {activeSet.answerCount - 3} more
                </span>
              ) : null}
            </div>
            {activeSet.latestAnswer ? (
              <div className="margo-feed-echoes-tab__preview">
                <div className="margo-feed-echoes-tab__preview-name" style={{ fontFamily: font }}>
                  <AuthorMeta
                    username={activeSet.latestAnswer.username || activeSet.latestAnswer.displayName}
                    size="compact"
                    metaAfterHandle={
                      <span className="margo-feed-echoes-tab__preview-time">
                        {activeSet.latestAnswer.timeLabel}
                      </span>
                    }
                  />
                </div>
                <EchoesSongStrip payload={activeSet.latestAnswer.payload} />
              </div>
            ) : null}
          </button>
          <button type="button" className="margo-feed-memory-card__action" aria-label="Open" onClick={() => openSet(activeSet.id)}>
            <ChevronRightIcon size={18} color="var(--bg)" />
          </button>
        </article>
      ) : null}
      <article className="margo-feed-echoes-tab__future">
        <p className="margo-feed-echoes-tab__future-title" style={{ fontFamily: font }}>
          Next question
        </p>
        <p className="margo-feed-echoes-tab__future-line" style={{ fontFamily: font }}>
          Future questions appear here as their own set
        </p>
      </article>
      {sets.filter((s) => !s.isActive).map((set) => (
        <button
          key={set.id}
          type="button"
          className="margo-feed-echoes-tab__link margo-mix-press"
          data-margo-acked={isAcked(set.id) ? 1 : undefined}
          onPointerDown={() => ack(set.id)}
          onClick={() => openSet(set.id)}
        >
          {set.title}
        </button>
      ))}
    </main>
  )
}