'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { EchoesAnswerGridTile } from '@/components/echoes-answer-grid-tile'
import type { EchoSetAnswersPage } from '@/lib/echoes/types'
import { feedReturnFallbackHref } from '@/lib/feed-exit-nav'
import { openFeedEchoesAnswer, openFeedEchoesPerson } from '@/lib/feed-mix-nav'
import { formatAnswerCount } from '@/lib/echoes/set-list'
import { echoQuestionCategoryLabel, echoQuestionTimeLeft } from '@/lib/echoes/question-meta'
import { useAuthGate } from '@/components/supabase-auth-provider'
import { useRegisterNavBack } from '@/components/nav-back'
import { FEED_TYPE_SCALE, TYPE, UI_FONT } from '@/lib/fonts'

const font = UI_FONT

type SortMode = 'top' | 'new' | 'following'

function EchoesQuestionPageSkeleton() {
  return (
    <div className="margo-echoes-question-page margo-echoes-question-page--skeleton" aria-busy="true" aria-label="Loading question">
      <div className="margo-echoes-question-page__head">
        <SkelBox className="margo-echoes-question-page__sk-title" />
        <SkelBox className="margo-echoes-question-page__sk-meta" />
      </div>
      <div className="margo-echoes-question-page__sk-chips" />
      <div className="margo-echoes-question-page__grid">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="margo-echoes-answer-tile margo-echoes-answer-tile--skeleton" aria-hidden />
        ))}
      </div>
    </div>
  )
}

function SkelBox({ className }: { className: string }) {
  return <div className={className} aria-hidden />
}

export function EchoesSetView({ setId }: { setId: string }) {
  const router = useRouter()
  const { requireAuth } = useAuthGate()
  const [sort, setSort] = useState<SortMode>('top')
  const [title, setTitle] = useState('')
  const [questionId, setQuestionId] = useState('')
  const [answerCount, setAnswerCount] = useState<number | null>(null)
  const [endsAt, setEndsAt] = useState<string | null>(null)
  const [category, setCategory] = useState('Echoes')
  const [rows, setRows] = useState<EchoSetAnswersPage['rows']>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const loadPage = useCallback(
    async (cursorArg: string | null, append: boolean) => {
      if (append) setLoadingMore(true)
      try {
        const qs = new URLSearchParams({
          sort,
          limit: '20',
          filter: sort === 'following' ? 'following' : 'everyone',
        })
        if (cursorArg) qs.set('cursor', cursorArg)
        const res = await fetch(`/api/echoes/sets/${encodeURIComponent(setId)}?${qs}`)
        const data = (await res.json()) as EchoSetAnswersPage & { error?: string }
        if (!res.ok) throw new Error(data.error ?? 'load_failed')
        setTitle(data.title)
        setQuestionId(data.questionId)
        setAnswerCount(data.answerCount)
        setEndsAt(data.endsAt ?? null)
        setCategory(echoQuestionCategoryLabel(data.answerType))
        setNextCursor(data.nextCursor ?? null)
        setRows((prev) => (append ? [...prev, ...(data.rows ?? [])] : data.rows ?? []))
        setReady(true)
      } catch {
        if (!append) {
          setRows([])
          setReady(true)
        }
      } finally {
        setLoadingMore(false)
      }
    },
    [setId, sort],
  )

  useEffect(() => {
    setReady(false)
    setRows([])
    setNextCursor(null)
    setAnswerCount(null)
    void loadPage(null, false)
  }, [loadPage, sort, setId])

  useRegisterNavBack({ preferHistory: true, fallbackHref: feedReturnFallbackHref() })

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !nextCursor || loadingMore || !ready) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && nextCursor && !loadingMore) {
          void loadPage(nextCursor, true)
        }
      },
      { rootMargin: '240px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [nextCursor, loadingMore, ready, loadPage])

  const startAnswer = () => {
    if (!requireAuth() || !questionId) return
    openFeedEchoesAnswer(router, questionId, setId)
  }

  const metaLine = useMemo(() => {
    if (answerCount === null) return ''
    const parts = [formatAnswerCount(answerCount), category]
    const left = echoQuestionTimeLeft(endsAt, true)
    if (left) parts.push(left)
    return parts.join(' • ')
  }, [answerCount, category, endsAt])

  const sortChips: { id: SortMode; label: string }[] = [
    { id: 'top', label: 'Top' },
    { id: 'new', label: 'New' },
    { id: 'following', label: 'Following' },
  ]

  if (!ready) {
    return <EchoesQuestionPageSkeleton />
  }

  return (
    <div className="margo-echoes-question-page">
      <header className="margo-echoes-question-page__head">
        <div className="margo-echoes-question-page__head-text">
          <h1 className="margo-echoes-question-page__title" style={{ fontFamily: font, fontSize: TYPE.body }}>
            {title}
          </h1>
          {metaLine ? (
            <p className="margo-echoes-question-page__meta" style={{ fontFamily: font, fontSize: FEED_TYPE_SCALE.sectionLabel }}>
              {metaLine}
            </p>
          ) : null}
        </div>
        <button type="button" className="margo-echoes-question-page__answer-btn" style={{ fontFamily: font }} onClick={startAnswer}>
          Add your answer
        </button>
      </header>

      <div className="margo-echoes-question-page__sort" role="tablist" aria-label="Sort answers">
        {sortChips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            role="tab"
            aria-selected={sort === chip.id}
            className={`margo-echoes-question-page__sort-chip${sort === chip.id ? ' margo-echoes-question-page__sort-chip--active' : ''}`}
            style={{ fontFamily: font }}
            onClick={() => setSort(chip.id)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="margo-echoes-question-page__status" style={{ fontFamily: font }}>
          No answers yet.
        </p>
      ) : (
        <div className="margo-echoes-question-page__grid">
          {rows.map((row) => (
            <EchoesAnswerGridTile key={row.answerId} row={row} setId={setId} onOpen={() => openFeedEchoesPerson(router, setId, row.profileId)} />
          ))}
        </div>
      )}

      <div ref={sentinelRef} className="margo-echoes-question-page__sentinel" aria-hidden />
      <div className="margo-echoes-question-page__sticky-cta">
        <button type="button" className="margo-echoes-question-page__sticky-btn" style={{ fontFamily: font }} onClick={startAnswer}>
          Add your answer
        </button>
      </div>
    </div>
  )
}