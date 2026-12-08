import { NextResponse } from 'next/server'
import { loadEchoFeedSetCards } from '@/lib/echoes/load-feed-set-cards'

const SUCCESS_CACHE = {
  'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
}

const ERROR_NO_STORE = {
  'Cache-Control': 'no-store',
}

export async function GET() {
  try {
    const cards = await loadEchoFeedSetCards()
    return NextResponse.json({ sets: cards }, { headers: SUCCESS_CACHE })
  } catch (e) {
    console.error('[echoes/sets]', e)
    return NextResponse.json(
      { error: 'echoes_sets_unavailable' },
      { status: 500, headers: ERROR_NO_STORE },
    )
  }
}