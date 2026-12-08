/** Keyset cursor: ISO timestamp + uuid, url-safe base64. */

export type EchoKeysetCursor = { createdAt: string; id: string; endsAt?: string | null }

export function encodeEchoCursor(cursor: EchoKeysetCursor): string {
  const raw =
    cursor.endsAt != null && cursor.endsAt !== ''
      ? `e:${cursor.endsAt}\t${cursor.createdAt}\t${cursor.id}`
      : `${cursor.createdAt}\t${cursor.id}`
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(raw, 'utf8').toString('base64url')
  }
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeEchoCursor(raw: string | null | undefined): EchoKeysetCursor | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  try {
    let decoded: string
    if (typeof Buffer !== 'undefined') {
      decoded = Buffer.from(trimmed, 'base64url').toString('utf8')
    } else {
      const b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/')
      decoded = atob(b64)
    }
    if (decoded.startsWith('e:')) {
      const parts = decoded.slice(2).split('\t')
      if (parts.length !== 3) return null
      const [endsAt, createdAt, id] = parts
      if (!endsAt || !createdAt || !id) return null
      return { endsAt, createdAt, id }
    }
    const tab = decoded.indexOf('\t')
    if (tab < 0) return null
    const createdAt = decoded.slice(0, tab)
    const id = decoded.slice(tab + 1)
    if (!createdAt || !id) return null
    return { createdAt, id }
  } catch {
    return null
  }
}