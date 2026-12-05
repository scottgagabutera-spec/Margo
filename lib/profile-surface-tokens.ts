/**
 * Profile surface (You / public profile) — approved redesign scale.
 * Five sizes only: 20, 16, 14, 13, 11 (px).
 */
/** Section title + button spec — must match docs/brand-system.md (see brand-system-sync.test.ts). */
export const PROFILE_BRAND = {
  sectionTitle: {
    fontFamily: 'var(--font-sora), sans-serif',
    fontSizeRem: '0.875rem',
    fontSizePx: 14,
    fontWeight: 600,
    marginBottomPx: 8,
  },
  button: {
    heightPx: 36,
    fontSizeRem: '0.8125rem',
    fontSizePx: 13,
    minTouchPx: 44,
  },
} as const

export const PROFILE_SURFACE = {
  padX: 16,
  sectionGap: 12,
  innerGap: 8,
  radiusBtn: 10,
  radiusCard: 12,
  radiusAvatar: 18,
  avatar: 64,
  avatarGapName: 12,
  topBar: 44,
  btnH: 36,
  btnFont: 13,
  socialTile: 28,
  chipH: 28,
  favoriteAvatar: 48,
  signatureStripH: 52,
  memoryCard: 104,
  songTile: 96,
  tabsH: 40,
  addTileH: 84,
  colIpad: 320,
  colLaptop: 340,
  contentMax: 1120,
  type: {
    name: '1.25rem',
    stat: '1rem',
    body: '0.875rem',
    btn: '0.8125rem',
    label: '0.6875rem',
  },
} as const