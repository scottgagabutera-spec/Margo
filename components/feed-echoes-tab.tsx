'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRightIcon } from '@/components/icons'
import { MargoAvatar } from '@/components/margo-avatar'
import type { EchoFeedBlockSnapshot } from '@/lib/echoes/types'
import type { EchoQuestionFilter, EchoQuestionListItem } from '@/lib/echoes/question-list'
import { formatAnswerCount, formatAnswerCountShort } from '@/lib/echoes/set-list'
import { echoQuestionCategoryLabel, echoQuestionTimeLeft } from '@/lib/echoes/question-meta'
import { openFeedEchoesAnswer, openFeedEchoesSet } from '@/lib/feed-mix-nav'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { useTapAck } from '@/hooks/use-tap-ack'
import { UI_FONT } from '@/lib/fonts'

const font = UI_FONT
const BODY_PAD = { paddingBottom: 'var(--margo-page-padding-bottom)' } as const

const FILTERS: { id: EchoQuestionFilter; label: string }[] = [
  { id: 'for_you', label: 'For you' },
  { id: 'music', label: 'Music' },
  { id: 'life', label: 'Life' },
  { id: 'artists', label: 'Artists' },
  { id: 'closed', label: 'Closed' },
]

function SkelBox({ className }: { className: string }) {
  return <div className={className} aria-hidden />
}

function FeedEchoesSkeleton() {
  return (
    <main className="margo-feed-column margo-feed-echoes-hub margo-feed-tab-side-gutter" style={BODY_PAD}>
      <SkelBox className="margo-feed-echoes-hub__live margo-feed-echoes-hub__live--skeleton" />
      <div className="margo-feed-echoes-hub__sk-chips" />
      <SkelBox className="margo-feed-echoes-hub__sk-trend" />
    </main>
  )
}

function FeedEchoesError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="margo-feed-column margo-feed-echoes-hub margo-feed-tab-side-gutter" style={BODY_PAD}>
      <p style={{ fontFamily: font, fontSize: '0.8125rem', color: 'var(--text-muted)', textAlign: 'center', padding: '48px 0' }}>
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
  const { requireAuth } = useAuthGate()
  const { ack, isAcked } = useTapAck()
  const [featured, setFeatured] = useState<EchoQuestionListItem | null>(null)
  const [block, setBlock] = useState<EchoFeedBlockSnapshot | null>(null)
  const [trending, setTrending] = useState<EchoQuestionListItem[]>([])
  const [filter, setFilter] = useState<EchoQuestionFilter>('for_you')
  const [items, setItems] = useState<EchoQuestionListItem[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(fetchEnabled)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const loadFeatured = useCallback(async () => {
    const res = await fetch('/api/echoes/questions?mode=featured')
    if (!res.ok) throw new Error()
    const data = await res.json()
    setFeatured(data.featured ?? null)
    setBlock(data.block ?? null)
  }, [])

  const loadTrending = useCallback(async () => {
    const res = await fetch('/api/echoes/questions?mode=trending')
    if (!res.ok) throw new Error()
    const data = await res.json()
    setTrending(data.trending ?? [])
  }, [])

  const loadList = useCallback(async (f: EchoQuestionFilter, cursor: string | null, append: boolean) => {
    if (append) setLoadingMore(true)
    else setLoading(true)
    try {
      const qs = new URLSearchParams({ filter: f })
      if (cursor) qs.set('cursor', cursor)
      const res = await fetch(`/api/echoes/questions?${qs}`)
      if (!res.ok) throw new Error()
      const data = await res.json()
      setItems((prev) => (append ? [...prev, ...(data.items ?? [])] : data.items ?? []))
      setNextCursor(data.nextCursor ?? null)
      setError(false)
    } catch {
      if (!append) {
        setItems([])
        setError(true)
      }
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  const bootstrap = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      await Promise.all([loadFeatured(), loadTrending()])
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [loadFeatured, loadTrending])

  useEffect(() => {
    if (!fetchEnabled) return
    void bootstrap()
  }, [fetchEnabled, bootstrap])

  useEffect(() => {
    if (!fetchEnabled) return
    setItems([])
    setNextCursor(null)
    void loadList(filter, null, false)
  }, [filter, fetchEnabled, loadList])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !nextCursor || loadingMore || !fetchEnabled) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadList(filter, nextCursor, true)
      },
      { rootMargin: '200px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [nextCursor, loadingMore, filter, fetchEnabled, loadList])

  const openSet = (setId: string) => openFeedEchoesSet(router, setId)

  const startAnswer = (question: EchoQuestionListItem) => {
    if (!requireAuth()) return
    openFeedEchoesAnswer(router, question.questionId, question.setId)
  }

  const avatars = block?.avatarUrls ?? []

  if (loading && !featured && items.length === 0 && !error) {
    return <FeedEchoesSkeleton />
  }
  if (error && !featured && items.length === 0) {
    return <FeedEchoesError onRetry={() => void bootstrap()} />
  }

  const live = featured
  const liveMeta = live
    ? [
        formatAnswerCount(live.answerCount),
        echoQuestionTimeLeft(live.endsAt, live.isActive),
      ]
        .filter(Boolean)
        .join(' • ')
    : ''

  return (
    <main className="margo-feed-column margo-feed-echoes-hub margo-feed-tab-side-gutter" style={BODY_PAD}>
      {live ? (
        <article className="margo-feed-echoes-hub__live">
          <p className="margo-feed-echoes-hub__live-kicker" style={{ fontFamily: font }}>
            Live now
          </p>
          <button
            type="button"
            className="margo-feed-echoes-hub__live-main margo-mix-press"
            data-margo-acked={isAcked('live') ? 1 : undefined}
            onPointerDown={() => ack('live')}
            onClick={() => openSet(live.setId)}
          >
            <p className="margo-feed-echoes-hub__live-title" style={{ fontFamily: font }}>
              {live.title}
            </p>
            <div className="margo-feed-echoes-hub__live-foot">
              <span className="margo-feed-echoes-hub__live-avatars" aria-hidden>
                {avatars.slice(0, 3).map((url, i) => (
                  <MargoAvatar key={`${url}-${i}`} size="xs" imageUrl={url} displayName="Member" />
                ))}
              </span>
              <span className="margo-feed-echoes-hub__live-meta" style={{ fontFamily: font }}>
                {liveMeta}
              </span>
            </div>
          </button>
          <button
            type="button"
            className="margo-feed-echoes-hub__live-answer"
            style={{ fontFamily: font }}
            onClick={() => startAnswer(live)}
          >
            Answer
          </button>
        </article>
      ) : null}

      <div className="margo-feed-echoes-hub__chips" role="tablist" aria-label="Question filters">
        {FILTERS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            role="tab"
            aria-selected={filter === chip.id}
            className={`margo-feed-echoes-hub__chip${filter === chip.id ? ' margo-feed-echoes-hub__chip--active' : ''}`}
            style={{ fontFamily: font }}
            onClick={() => setFilter(chip.id)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {trending.length > 0 ? (
        <section className="margo-feed-echoes-hub__trending" aria-label="Trending">
          <p className="margo-feed-echoes-hub__section-label" style={{ fontFamily: font }}>
            Trending
          </p>
          <div className="margo-feed-echoes-hub__trend-scroller">
            {trending.map((q) => {
              const meta = [
                `${formatAnswerCountShort(q.answerCount)} answers`,
                echoQuestionTimeLeft(q.endsAt, q.isActive),
              ]
                .filter(Boolean)
                .join(' · ')
              return (
                <button
                  key={q.questionId}
                  type="button"
                  className="margo-feed-echoes-hub__trend-card margo-mix-press"
                  data-margo-acked={isAcked(q.questionId) ? 1 : undefined}
                  onPointerDown={() => ack(q.questionId)}
                  onClick={() => openSet(q.setId)}
                >
                  <p className="margo-feed-echoes-hub__trend-title" style={{ fontFamily: font }}>
                    {q.title}
                  </p>
                  <p className="margo-feed-echoes-hub__trend-meta" style={{ fontFamily: font }}>
                    {meta}
                  </p>
                </button>
              )
            })}
          </div>
        </section>
      ) : null}

      <section className="margo-feed-echoes-hub__all" aria-label="All questions">
        <p className="margo-feed-echoes-hub__section-label" style={{ fontFamily: font }}>
          All questions
        </p>
        <ul className="margo-feed-echoes-hub__list">
          {items.map((q) => {
            const sub = [
              `${formatAnswerCountShort(q.answerCount)} answers`,
              echoQuestionCategoryLabel(q.answerType),
              !q.isActive ? 'Closed' : null,
            ]
              .filter(Boolean)
              .join(' · ')
            return (
              <li key={q.questionId}>
                <button
                  type="button"
                  className="margo-feed-echoes-hub__list-row margo-mix-press"
                  data-margo-acked={isAcked(`list-${q.questionId}`) ? 1 : undefined}
                  onPointerDown={() => ack(`list-${q.questionId}`)}
                  onClick={() => openSet(q.setId)}
                >
                  <span className="margo-feed-echoes-hub__list-text">
                    <span className="margo-feed-echoes-hub__list-title" style={{ fontFamily: font }}>
                      {q.title}
                    </span>
                    <span className="margo-feed-echoes-hub__list-sub" style={{ fontFamily: font }}>
                      {sub}
                    </span>
                  </span>
                  <ChevronRightIcon size={18} color="var(--gold)" />
                </button>
              </li>
            )
          })}
        </ul>
        <div ref={sentinelRef} className="margo-feed-echoes-hub__sentinel" aria-hidden />
        {loadingMore ? (
          <p className="margo-feed-echoes-hub__loading-more" style={{ fontFamily: font }}>
            Loading…
          </p>
        ) : null}
      </section>
    </main>
  )
}