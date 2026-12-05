import { PROFILE_SURFACE } from './profile-surface-tokens.ts'

export type ProfileLayoutPreset = 'listener' | 'artist'

export type ProfileTabsOffsetInput = {
  preset: ProfileLayoutPreset
  /** Include a one-line bio block */
  hasBio?: boolean
  /** Include signature lyric strip */
  hasSignature?: boolean
  /** Include memories horizontal strip (section title + row) */
  hasMemoriesStrip?: boolean
  /** Include favorites chips + avatar row */
  hasFavorites?: boolean
  /** Artist social icons live in header — omit standalone social row */
  socialInHeader?: boolean
  safeAreaTopPx?: number
}

/**
 * Estimated document Y of the profile content tabs row top (mobile 390px width).
 * Uses PROFILE_SURFACE tokens only — for regression guard (< 780 on 844 viewport).
 */
export function estimateProfileTabsTopY(input: ProfileTabsOffsetInput): number {
  const s = PROFILE_SURFACE
  const gap = s.sectionGap
  const inner = s.innerGap
  let y = (input.safeAreaTopPx ?? 0) + 4

  const block = (h: number) => {
    y += h + gap
  }

  block(s.topBar + inner)
  block(s.avatar)
  if (input.hasBio !== false) block(40)
  block(48)
  block(s.btnH)
  const socialInHeader = input.socialInHeader !== false
  if (input.preset === 'artist' && !socialInHeader) block(s.socialTile)
  if (input.hasSignature !== false) block(s.signatureStripH)
  if (input.preset === 'artist') {
    block(14 + 6)
    block(s.songTile + 28)
  }
  if (input.hasMemoriesStrip !== false) block(14 + 6 + s.memoryCard)
  if (input.hasFavorites !== false) block(14 + 6 + s.chipH + s.favoriteAvatar)
  y -= gap
  return Math.round(y)
}