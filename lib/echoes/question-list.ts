import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { loadActiveEchoQuestion } from './load-active'
import { decodeEchoCursor, encodeEchoCursor, type EchoKeysetCursor } from './cursor'
import type { EchoAnswerType } from './types'

export type EchoQuestionFilter = 'for_you' | 'music' | 'life' | 'artists' | 'closed'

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

function filterApplies(filter: EchoQuestionFilter, row: {
  answer_type: string
  is_active: boolean
  ends_at: string | null
}): boolean {
  const now = Date.now()
  const ended = row.ends_at ? Date.parse(row.ends_at) < now : false
  const closed = !row.is_active || ended
  switch (filter) {
    case 'music':
      return row.answer_type === 'song'
    case 'life':
      return row.answer_type === 'text' || row.answer_type === 'event'
    case 'artists':
      return row.answer_type === 'quiz'
    case 'closed':
      return closed
    case 'for_you':
    default:
      return !closed
  }
}

async function attachAnswerCounts(
  questionIds: string[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (!questionIds.length) return map
  const admin = getSupabaseAdmin()
  const { data } = await admin.from('echo_answers').select('question_id').in('question_id', questionIds)
  for (const row of data ?? []) {
    const qid = row.question_id as string
    map.set(qid, (map.get(qid) ?? 0) + 1)
  }
  return map
}

function sortForFilter(
  a: EchoQuestionListItem,
  b: EchoQuestionListItem,
  filter: EchoQuestionFilter,
): number {
  if (filter === 'for_you') {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
    if (a.answerCount !== b.answerCount) return b.answerCount - a.answerCount
  }
  if (filter === 'closed') {
    const ae = a.endsAt ? Date.parse(a.endsAt) : 0
    const be = b.endsAt ? Date.parse(b.endsAt) : 0
    if (ae !== be) return be - ae
  }
  const ac = Date.parse(a.createdAt)
  const bc = Date.parse(b.createdAt)
  if (ac !== bc) return bc - ac
  return b.questionId.localeCompare(a.questionId)
}

function afterCursor(item: EchoQuestionListItem, cursor: EchoKeysetCursor): boolean {
  const ic = Date.parse(item.createdAt)
  const cc = Date.parse(cursor.createdAt)
  if (ic < cc) return true
  if (ic > cc) return false
  return item.questionId < cursor.id
}

export async function loadEchoQuestionsPage(input: {
  filter: EchoQuestionFilter
  cursor?: string | null
  limit?: number
}): Promise<EchoQuestionsPage> {
  const limit = Math.min(Math.max(input.limit ?? PAGE_SIZE, 1), PAGE_SIZE)
  const filter = input.filter
  const cursor = decodeEchoCursor(input.cursor)

  const admin = getSupabaseAdmin()
  const { data: questions, error } = await admin
    .from('echo_questions')
    .select('id, set_id, title, answer_type, is_active, starts_at, ends_at, created_at')
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) throw error

  const setIds = [...new Set((questions ?? []).map((q) => q.set_id as string))]
  const { data: sets } = setIds.length
    ? await admin.from('echo_question_sets').select('id, slug').in('id', setIds)
    : { data: [] as { id: string; slug: string }[] }
  const slugBySet = new Map((sets ?? []).map((s) => [s.id, s.slug as string]))

  const filtered = (questions ?? []).filter((q) =>
    filterApplies(filter, {
      answer_type: q.answer_type as string,
      is_active: q.is_active as boolean,
      ends_at: q.ends_at as string | null,
    }),
  )

  const counts = await attachAnswerCounts(filtered.map((q) => q.id as string))

  const items: EchoQuestionListItem[] = filtered.map((q) => ({
    questionId: q.id as string,
    setId: q.set_id as string,
    setSlug: slugBySet.get(q.set_id as string) ?? '',
    title: q.title as string,
    answerType: q.answer_type as EchoAnswerType,
    isActive: q.is_active as boolean,
    answerCount: counts.get(q.id as string) ?? 0,
    startsAt: (q.starts_at as string | null) ?? null,
    endsAt: (q.ends_at as string | null) ?? null,
    createdAt: q.created_at as string,
  }))

  items.sort((a, b) => sortForFilter(a, b, filter))

  let start = 0
  if (cursor) {
    const idx = items.findIndex((it) => !afterCursor(it, cursor))
    start = idx >= 0 ? idx : items.length
  }

  const page = items.slice(start, start + limit)
  const last = page[page.length - 1]
  const nextCursor =
    start + limit < items.length && last
      ? encodeEchoCursor({ createdAt: last.createdAt, id: last.questionId })
      : null

  return { items: page, nextCursor }
}

export async function loadEchoTrendingQuestions(limit = 8): Promise<EchoQuestionListItem[]> {
  const { items } = await loadEchoQuestionsPage({ filter: 'for_you', limit: 40 })
  const active = await loadActiveEchoQuestion()
  const withoutActive = active
    ? items.filter((i) => i.questionId !== active.questionId)
    : items
  return [...withoutActive].sort((a, b) => b.answerCount - a.answerCount).slice(0, limit)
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