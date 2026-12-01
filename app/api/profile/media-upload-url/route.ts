import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { presignProfileMediaUpload } from '@/lib/r2/profile-media-presign'
import type { ProfileMediaKind } from '@/lib/r2/profile-media-keys'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !user) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
  }

  let body: { kind?: ProfileMediaKind; contentType?: string; byteLength?: number }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  }

  const kind = body.kind
  const contentType = body.contentType?.trim() || 'image/jpeg'
  const byteLength = body.byteLength ?? 0
  if (kind !== 'avatar' && kind !== 'cover') {
    return NextResponse.json({ error: 'kind must be avatar or cover' }, { status: 400 })
  }

  try {
    const presign = await presignProfileMediaUpload({
      profileId: user.id,
      kind,
      contentType,
      byteLength,
    })
    return NextResponse.json(presign)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Presign failed'
    const configGap = /not configured/i.test(msg)
    return NextResponse.json(
      {
        error: configGap
          ? 'Upload storage is not configured on this deployment (R2 env vars missing).'
          : msg,
      },
      { status: configGap ? 503 : 400 },
    )
  }
}