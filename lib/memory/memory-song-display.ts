import { resolveExternalListenUrl, externalListenAriaLabel } from '@/lib/moment/listen'
import type { MemoryPublic } from '@/lib/memory/types'

export type MemorySongRow = MemoryPublic['songs'][number]

function externalUrlFromLyricExcerpt(row: MemorySongRow): string | null {
  if (!row.isLyricOnly) return null
  const ex = (row.lyricExcerpt || '').trim()
  if (ex.startsWith('http://') || ex.startsWith('https://')) return ex
  return null
}

export function memorySongExternalListenUrl(song: MemorySongRow): string | null {
  if (memorySongPlayableCatalog(song)) return null
  const stored = externalUrlFromLyricExcerpt(song)
  if (stored) return stored
  return resolveExternalListenUrl({
    songTitle: song.songTitle,
    artistName: song.artistName,
    appleMusicUrl: song.appleMusicUrl,
    spotifyUrl: song.spotifyUrl,
    youtubeUrl: song.youtubeUrl,
  })
}

export function memorySongListenLabel(url: string): string {
  if (url.includes('genius.com')) return 'Listen on Genius'
  const aria = externalListenAriaLabel(url)
  if (aria.startsWith('Listen on')) return aria
  if (aria.startsWith('Open in')) return aria.replace('Open in', 'Listen on')
  return 'Listen elsewhere'
}

export function memorySongPlayableCatalog(song: MemorySongRow): boolean {
  return Boolean(song.songId && song.audioUrl && !song.isLyricOnly)
}

export function memoryPrimarySong(memory: MemoryPublic): MemorySongRow | null {
  return memory.songs[0] ?? null
}