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

function FeedEchoesHubSkeleton() {
  return (
    <main className="margo-feed-column margo-feed-echoes-hub margo-feed-tab-side-gutter" style={BODY_PAD} aria-busy="true">
      <div className="margo-feed-echoes-hub__live margo-feed-echoes-hub__live--skeleton" />
      <div className="margo-feed-echoes-hub__sk-chips" />
      <div className="margo-feed-echoes-hub__sk-trend" aria-hidden />
      <div className="margo-feed-echoes-hub__sk-list">
        {[0, 1, 2, 3].map((i) => (
          <p key={i} className="margo-feed-echoes-hub__sk-list-row" aria-hidden />
        ))}
      </div>
    </main>
  )
}

export function FeedEchoesTab({ fetchEnabled = true }: { fetchEnabled?: boolean }) {
  const router = useRouter()
  const { requireAuth } = useAuthGate()
  const [featured, setFeatured] = useState<EchoQuestionListItem | null>(null)
  const [block, setBlock] = useState<EchoFeedBlockSnapshot | null>(null)
  const [trending, setTrending] = useState<EchoQuestionListItem[]>([])
  const [filter, setFilter] = useState<EchoQuestionFilter>('for_you')
  const [items, setItems] = useState<EchoQuestionListItem[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [bootstrapped, setBootstrapped] = useState(false)
  const [filterLoading, setFilterLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const loadHub = useCallback(async (f: EchoQuestionFilter) => {
    const res = await fetch(`/api/echoes/questions?mode=hub&filter=${encodeURIComponent(f)}`)
    if (!res.ok) throw new Error()
    const data = await res.json()
    setFeatured(data.featured ?? null)
    setBlock(data.block ?? null)
    setTrending(data.trending ?? [])
    setItems(data.items ?? [])
    setNextCursor(data.nextCursor ?? null)
    setError(false)
  }, [])

  useEffect(() => {
    if (!fetchEnabled) return
    let cancelled = false
    void (async () => {
      try {
        await loadHub('for_you')
        if (!cancelled) {
          setBootstrapped(true)
        }
      } catch {
        if (!cancelled) setError(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [fetchEnabled, loadHub])

  useEffect(() => {
    if (!fetchEnabled || !bootstrapped || filter === 'for_you') return
    let cancelled = false
    setFilterLoading(true)
    void (async () => {
      try {
        const qs = new URLSearchParams({ filter })
        const res = await fetch(`/api/echoes/questions?${qs}`)
        if (!res.ok) throw new Error()
        const data = await res.json()
        if (cancelled) return
        setItems(data.items ?? [])
        setNextCursor(data.nextCursor ?? null)
      } catch {
        if (!cancelled) setItems([])
      } finally {
        if (!cancelled) setFilterLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [filter, fetchEnabled, bootstrapped])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !nextCursor || loadingMore || filterLoading || !fetchEnabled) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return
        void (async () => {
          setLoadingMore(true)
          try {
            const qs = new URLSearchParams({ filter })
            qs.set('cursor', nextCursor)
            const res = await fetch(`/api/echoes/questions?${qs}`)
            const data = await res.json()
            if (!res.ok) throw new Error()
            setItems((prev) => [...prev, ...(data.items ?? [])])
            setNextCursor(data.nextCursor ?? null)
          } catch {
            /* keep page */
          } finally {
            setLoadingMore(false)
          }
        })()
      },
      { rootMargin: '200px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [nextCursor, loadingMore, filterLoading, filter, fetchEnabled])

  const openSet = (setId: string) => openFeedEchoesSet(router, setId)

  const startAnswer = (question: EchoQuestionListItem) => {
    if (!requireAuth()) return
    openFeedEchoesAnswer(router, question.questionId, question.setId)
  }

  if (!bootstrapped && !error) {
    return <FeedEchoesHubSkeleton />
  }

  if (error && !featured) {
    return (
      <main className="margo-feed-column margo-feed-echoes-hub margo-feed-tab-side-gutter" style={BODY_PAD}>
        <p style={{ fontFamily: font, fontSize: '0.8125rem', color: 'var(--text-muted)', textAlign: 'center', padding: '48px 0' }}>
          Couldn&apos;t load Echoes.{' '}
          <button type="button" onClick={() => void loadHub(filter).then(() => setBootstrapped(true))} style={{ border: 'none', background: 'none', color: 'var(--gold)', font: 'inherit', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
            Try again
          </button>
        </p>
      </main>
    )
  }

  const live = featured
  const avatars = block?.avatarUrls ?? []
  const liveMeta = live
    ? [formatAnswerCount(live.answerCount), echoQuestionTimeLeft(live.endsAt, live.isActive)].filter(Boolean).join(' • ')
    : ''

  return (
    <main className="margo-feed-column margo-feed-echoes-hub margo-feed-tab-side-gutter" style={BODY_PAD}>
      {live ? (
        <article className="margo-feed-echoes-hub__live">
          <p className="margo-feed-echoes-hub__live-kicker" style={{ fontFamily: font }}>
            Live now
          </p>
          <button type="button" className="margo-feed-echoes-hub__live-main margo-mix-press" onClick={() => openSet(live.setId)}>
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
          <button type="button" className="margo-feed-echoes-hub__live-answer" style={{ fontFamily: font }} onClick={() => startAnswer(live)}>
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
              const meta = [`${formatAnswerCountShort(q.answerCount)} answers`, echoQuestionTimeLeft(q.endsAt, q.isActive)].filter(Boolean).join(' · ')
              return (
                <button key={q.questionId} type="button" className="margo-feed-echoes-hub__trend-card margo-mix-press" onClick={() => openSet(q.setId)}>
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

      <section className="margo-feed-echoes-hub__all" aria-label="All questions" aria-busy={filterLoading || undefined}>
        <p className="margo-feed-echoes-hub__section-label" style={{ fontFamily: font }}>
          All questions
        </p>
        <ul className="margo-feed-echoes-hub__list">
          {items.map((q) => {
            const sub = [`${formatAnswerCountShort(q.answerCount)} answers`, echoQuestionCategoryLabel(q.answerType), !q.isActive ? 'Closed' : null].filter(Boolean).join(' · ')
            return (
              <li key={q.questionId}>
                <button type="button" className="margo-feed-echoes-hub__list-row margo-mix-press" onClick={() => openSet(q.setId)}>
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
        {loadingMore ? <p className="margo-feed-echoes-hub__loading-more" style={{ fontFamily: font }}>Loading…</p> : null}
      </section>
    </main>
  )
}