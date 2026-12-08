import { NextResponse } from 'next/server'
import { loadEchoFeedSetCards } from '@/lib/echoes/load-feed-set-cards'

const CACHE = {
  'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
}

export async function GET() {
  try {
    const cards = await loadEchoFeedSetCards()
    return NextResponse.json({ sets: cards }, { headers: CACHE })
  } catch (e) {
    console.error('[echoes/sets]', e)
    return NextResponse.json({ sets: [] })
  }
}