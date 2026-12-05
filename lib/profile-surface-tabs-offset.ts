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
  /** Visible viewport height on phone (e.g. ~680 with chrome + tab bar). */
  visibleViewportPx?: number
  /** Owner empty memories uses 44px strip instead of full tile */
  compactMemoryEmpty?: boolean
  /** External links icon row under bio */
  hasProfileLinksRow?: boolean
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
  if (input.hasProfileLinksRow) block(36)
  block(48)
  block(s.btnH)
  const socialInHeader = input.socialInHeader !== false
  if (input.preset === 'artist' && !socialInHeader && !input.hasProfileLinksRow) block(s.socialTile)
  if (input.hasSignature !== false) block(s.signatureStripH)
  if (input.preset === 'artist') {
    block(14 + 6)
    block(s.songTile + 28)
  }
  if (input.hasMemoriesStrip !== false) {
    const memH = input.compactMemoryEmpty !== false ? 44 : s.memoryCard
    block(14 + 6 + memH)
  }
  if (input.hasFavorites !== false) block(14 + 6 + s.chipH + 44)
  y -= gap
  void input.visibleViewportPx
  return Math.round(y)
}