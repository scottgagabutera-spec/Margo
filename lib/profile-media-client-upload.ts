import { createClient } from '@/lib/supabase/client'
import { putCatalogFileWithRetry } from '@/lib/r2/client-catalog-upload'
import type { ProfileMediaKind } from '@/lib/r2/profile-media-keys'

const supabase = createClient()

function normalizeContentType(file: File): string {
  const t = file.type?.trim()
  if (t && t.startsWith('image/')) return t
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.webp')) return 'image/webp'
  return 'image/jpeg'
}

async function presignAndPut(userId: string, kind: ProfileMediaKind, file: File): Promise<string> {
  if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    throw new Error('Please choose an image file.')
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be under 5MB.')
  }

  const contentType = normalizeContentType(file)
  const presignRes = await fetch('/api/profile/media-upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, contentType, byteLength: file.size }),
  })
  if (!presignRes.ok) {
    const err = await presignRes.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || 'Upload failed')
  }
  const presign = (await presignRes.json()) as {
    url: string
    headers: Record<string, string>
    publicUrl: string
  }
  await putCatalogFileWithRetry(presign, file, 'artwork')
  const freshUrl = `${presign.publicUrl}?t=${Date.now()}`
  const column = kind === 'avatar' ? 'avatar_url' : 'cover_url'
  const { error: updateError } = await supabase.from('profiles').update({ [column]: freshUrl }).eq('id', userId)
  if (updateError) throw updateError
  return freshUrl
}

export async function uploadProfileAvatar(userId: string, file: File): Promise<string> {
  return presignAndPut(userId, 'avatar', file)
}

export async function uploadProfileCover(userId: string, file: File): Promise<string> {
  return presignAndPut(userId, 'cover', file)
}