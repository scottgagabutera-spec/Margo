import { NextRequest, NextResponse } from 'next/server'
import {
  loadEchoFeaturedQuestion,
  loadEchoQuestionsPage,
  loadEchoTrendingQuestions,
  type EchoQuestionFilter,
} from '@/lib/echoes/question-list'
import { loadEchoFeedBlock } from '@/lib/echoes/load-active'
import { createClient } from '@/lib/supabase/server'

const SUCCESS_CACHE = {
  'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
}

const ERROR_NO_STORE = {
  'Cache-Control': 'no-store',
}

function parseFilter(raw: string | null): EchoQuestionFilter {
  switch (raw?.trim().toLowerCase()) {
    case 'music':
      return 'music'
    case 'life':
      return 'life'
    case 'closed':
      return 'closed'
    default:
      return 'for_you'
  }
}

export async function GET(request: NextRequest) {
  try {
    const mode = request.nextUrl.searchParams.get('mode')?.trim().toLowerCase()
    if (mode === 'hub') {
      const filter = parseFilter(request.nextUrl.searchParams.get('filter'))
      const supabase = await createClient()
      const { data: { user } } = await supabase.auth.getUser()
      const [featured, trending, page] = await Promise.all([
        loadEchoFeaturedQuestion(),
        loadEchoTrendingQuestions(8),
        loadEchoQuestionsPage({ filter, cursor: null }),
      ])
      const block = await loadEchoFeedBlock(user?.id ?? null)
      const headers = user ? ERROR_NO_STORE : SUCCESS_CACHE
      return NextResponse.json({ featured, block, trending, ...page }, { headers })
    }
    if (mode === 'featured') {
      const supabase = await createClient()
      const { data: { user } } = await supabase.auth.getUser()
      const featured = await loadEchoFeaturedQuestion()
      const block = await loadEchoFeedBlock(user?.id ?? null)
      const headers = user ? ERROR_NO_STORE : SUCCESS_CACHE
      return NextResponse.json({ featured, block }, { headers })
    }
    if (mode === 'trending') {
      const trending = await loadEchoTrendingQuestions(8)
      return NextResponse.json({ trending }, { headers: SUCCESS_CACHE })
    }

    const filter = parseFilter(request.nextUrl.searchParams.get('filter'))
    const cursor = request.nextUrl.searchParams.get('cursor')
    const page = await loadEchoQuestionsPage({ filter, cursor })
    return NextResponse.json(page, { headers: SUCCESS_CACHE })
  } catch (e) {
    console.error('[echoes/questions]', e)
    return NextResponse.json(
      { error: 'echoes_questions_unavailable' },
      { status: 500, headers: ERROR_NO_STORE },
    )
  }
}