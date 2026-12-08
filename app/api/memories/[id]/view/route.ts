import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { recordMemoryView } from '@/lib/memory/record-view'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id: memoryId } = await ctx.params
  try {
    const body = (await request.json().catch(() => ({}))) as { sessionId?: string }
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    const admin = getSupabaseAdmin()
    const { data: memory } = await admin
      .from('memories')
      .select('owner_profile_id')
      .eq('id', memoryId)
      .is('content_removed_at', null)
      .maybeSingle()

    if (!memory) {
      return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
    }

    const result = await recordMemoryView({
      memoryId,
      ownerProfileId: memory.owner_profile_id as string,
      viewerProfileId: user?.id ?? null,
      viewerSessionId: user ? null : sessionId || null,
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