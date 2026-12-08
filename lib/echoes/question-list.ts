import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { loadActiveEchoQuestion } from './load-active'
import { decodeEchoCursor, encodeEchoCursor } from './cursor'
import type { EchoAnswerType } from './types'

export type EchoQuestionFilter = 'for_you' | 'music' | 'life' | 'closed'

export type EchoQuestionListItem = {
  questionId: string
  setId: string
  setSlug: string
  title: string
  answerType: EchoAnswerType
  isActive: boolean
  answerCount: number
  startsAt: string | null
  endsAt: string | null
  createdAt: string
}

export type EchoQuestionsPage = {
  items: EchoQuestionListItem[]
  nextCursor: string | null
}

const PAGE_SIZE = 20

type QuestionRow = {
  id: string
  set_id: string
  title: string
  answer_type: string
  is_active: boolean
  starts_at: string | null
  ends_at: string | null
  created_at: string
}

function openQuestionsFilter(nowIso: string) {
  return `and(is_active.eq.true,or(ends_at.is.null,ends_at.gt.${nowIso}))`
}

function applyFilterQuery(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  filter: EchoQuestionFilter,
  nowIso: string,
) {
  switch (filter) {
    case 'music':
      return query.eq('answer_type', 'song').or(openQuestionsFilter(nowIso))
    case 'life':
      return query.in('answer_type', ['text', 'event']).or(openQuestionsFilter(nowIso))
    case 'closed':
      return query.or(`is_active.eq.false,ends_at.lt.${nowIso}`)
    case 'for_you':
    default:
      return query.or(openQuestionsFilter(nowIso))
  }
}

/** Bounded per-question head counts (same pattern as loadEchoFeaturedQuestion). */
async function attachAnswerCounts(questionIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (!questionIds.length) return map
  const admin = getSupabaseAdmin()
  const uniqueIds = [...new Set(questionIds)]
  await Promise.all(
    uniqueIds.map(async (qid) => {
      const { count, error } = await admin
        .from('echo_answers')
        .select('id', { count: 'exact', head: true })
        .eq('question_id', qid)
      if (!error && count != null) map.set(qid, count)
    }),
  )
  return map
}

async function mapRows(
  rows: QuestionRow[],
  counts: Map<string, number>,
  slugBySet: Map<string, string>,
): Promise<EchoQuestionListItem[]> {
  return rows.map((q) => ({
    questionId: q.id,
    setId: q.set_id,
    setSlug: slugBySet.get(q.set_id) ?? '',
    title: q.title,
    answerType: q.answer_type as EchoAnswerType,
    isActive: q.is_active,
    answerCount: counts.get(q.id) ?? 0,
    startsAt: q.starts_at,
    endsAt: q.ends_at,
    createdAt: q.created_at,
  }))
}

async function loadSetSlugs(setIds: string[]): Promise<Map<string, string>> {
  if (!setIds.length) return new Map()
  const admin = getSupabaseAdmin()
  const { data: sets } = await admin.from('echo_question_sets').select('id, slug').in('id', setIds)
  return new Map((sets ?? []).map((s) => [s.id as string, s.slug as string]))
}

export async function loadEchoQuestionsPage(input: {
  filter: EchoQuestionFilter
  cursor?: string | null
  limit?: number
}): Promise<EchoQuestionsPage> {
  const limit = Math.min(Math.max(input.limit ?? PAGE_SIZE, 1), PAGE_SIZE)
  const filter = input.filter
  const cursor = decodeEchoCursor(input.cursor)
  const nowIso = new Date().toISOString()
  const admin = getSupabaseAdmin()

  let query = admin
    .from('echo_questions')
    .select('id, set_id, title, answer_type, is_active, starts_at, ends_at, created_at')

  query = applyFilterQuery(query, filter, nowIso)

  if (cursor) {
    if (filter === 'closed') {
      const endsAt = cursor.endsAt ?? cursor.createdAt
      query = query.or(
        `ends_at.lt.${endsAt},and(ends_at.eq.${endsAt},created_at.lt.${cursor.createdAt}),and(ends_at.eq.${endsAt},created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`,
      )
    } else {
      query = query.or(
        `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`,
      )
    }
  }

  if (filter === 'for_you' || filter === 'music' || filter === 'life') {
    query = query
      .order('is_active', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
  } else {
    query = query.order('ends_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).order('id', { ascending: false })
  }

  const { data: questions, error } = await query.limit(limit + 1)
  if (error) throw error

  const rows = (questions ?? []) as QuestionRow[]
  const pageRows = rows.slice(0, limit)
  const hasMore = rows.length > limit
  const last = pageRows[pageRows.length - 1]

  const setIds = [...new Set(pageRows.map((q) => q.set_id))]
  const slugBySet = await loadSetSlugs(setIds)
  const counts = await attachAnswerCounts(pageRows.map((q) => q.id))
  const items = await mapRows(pageRows, counts, slugBySet)

  const nextCursor =
    hasMore && last
      ? encodeEchoCursor({
          createdAt: last.created_at,
          id: last.id,
          ...(filter === 'closed' ? { endsAt: last.ends_at ?? '' } : {}),
        })
      : null

  return { items, nextCursor }
}

export async function loadEchoTrendingQuestions(limit = 8): Promise<EchoQuestionListItem[]> {
  const nowIso = new Date().toISOString()
  const admin = getSupabaseAdmin()
  const active = await loadActiveEchoQuestion()

  let query = admin
    .from('echo_questions')
    .select('id, set_id, title, answer_type, is_active, starts_at, ends_at, created_at')
  query = applyFilterQuery(query, 'for_you', nowIso)
  const { data: questions, error } = await query.order('created_at', { ascending: false }).limit(40)
  if (error) throw error

  const rows = ((questions ?? []) as QuestionRow[]).filter((q) => q.id !== active?.questionId)
  const counts = await attachAnswerCounts(rows.map((q) => q.id))
  rows.sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))

  const top = rows.slice(0, limit)
  const slugBySet = await loadSetSlugs([...new Set(top.map((q) => q.set_id))])
  return await mapRows(top, counts, slugBySet)
}

export async function loadEchoFeaturedQuestion(): Promise<EchoQuestionListItem | null> {
  const active = await loadActiveEchoQuestion()
  if (!active) return null
  const admin = getSupabaseAdmin()
  const { data: q } = await admin
    .from('echo_questions')
    .select('id, set_id, title, answer_type, is_active, starts_at, ends_at, created_at')
    .eq('id', active.questionId)
    .maybeSingle()
  if (!q) return null
  const { count } = await admin
    .from('echo_answers')
    .select('id', { count: 'exact', head: true })
    .eq('question_id', active.questionId)
  const { data: setRow } = await admin
    .from('echo_question_sets')
    .select('slug')
    .eq('id', active.setId)
    .maybeSingle()
  return {
    questionId: q.id as string,
    setId: active.setId,
    setSlug: (setRow?.slug as string) ?? '',
    title: q.title as string,
    answerType: q.answer_type as EchoAnswerType,
    isActive: true,
    answerCount: count ?? 0,
    startsAt: (q.starts_at as string | null) ?? null,
    endsAt: (q.ends_at as string | null) ?? null,
    createdAt: q.created_at as string,
  }
}