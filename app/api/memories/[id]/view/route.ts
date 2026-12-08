import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { assembleMemoryPublic } from '@/lib/memory/assemble'
import { MEMORY_ROW_SELECT } from '@/lib/memory/columns'
import { isMemoryId } from '@/lib/memory/memory-id'
import { recordMemoryView } from '@/lib/memory/record-view'

const NO_STORE = { 'Cache-Control': 'private, no-store' }
const MIN_SESSION_LEN = 8

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id: memoryId } = await ctx.params
  if (!isMemoryId(memoryId)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { sessionId?: string }
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user && (!sessionId || sessionId.length < MIN_SESSION_LEN)) {
      return NextResponse.json({ error: 'session_required' }, { status: 400, headers: NO_STORE })
    }

    const { data: row, error } = await supabase
      .from('memories')
      .select(MEMORY_ROW_SELECT)
      .eq('id', memoryId)
      .is('content_removed_at', null)
      .maybeSingle()

    if (error || !row) {
      return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
    }

    const pub = await assembleMemoryPublic(row, user?.id ?? null)
    if (!pub) {
      return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
    }

    const result = await recordMemoryView({
      memoryId,
      ownerProfileId: pub.ownerProfileId,
      viewerProfileId: user?.id ?? null,
      viewerSessionId: user ? null : sessionId,
    })

    return NextResponse.json(
      { viewCount: result.viewCount, counted: result.counted },
      { headers: NO_STORE },
    )
  } catch (e) {
    console.error('[memories/view]', e)
    return NextResponse.json({ error: 'view_unavailable' }, { status: 500, headers: NO_STORE })
  }
}