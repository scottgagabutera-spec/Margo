import type { CSSProperties } from 'react'
import { UI_FONT } from '@/lib/fonts'
import { PROFILE_SURFACE } from '@/lib/profile-surface-tokens'

/** Settings, Edit profile, Studio, upload — aligned with docs/brand-system.md scale. */
export const DEPTH_PAGE = {
  padX: PROFILE_SURFACE.padX,
  sectionGap: PROFILE_SURFACE.sectionGap,
  innerGap: PROFILE_SURFACE.innerGap,
  radiusCard: PROFILE_SURFACE.radiusCard,
  radiusBtn: PROFILE_SURFACE.radiusBtn,
  maxWidth: 560,
  fontUi: UI_FONT,
  fontSora: 'var(--font-sora), sans-serif',
  type: PROFILE_SURFACE.type,
} as const

export const depthPageShell: CSSProperties = {
  maxWidth: DEPTH_PAGE.maxWidth,
  margin: '0 auto',
  padding: `calc(var(--nav-height, 72px) + 12px) ${DEPTH_PAGE.padX}px var(--margo-page-padding-bottom)`,
  boxSizing: 'border-box',
}

export const depthPageTitle: CSSProperties = {
  fontFamily: DEPTH_PAGE.fontSora,
  fontSize: DEPTH_PAGE.type.name,
  fontWeight: 600,
  color: 'var(--text)',
  margin: '0 0 12px',
  letterSpacing: '-0.01em',
}

export const depthSectionTitle: CSSProperties = {
  fontFamily: DEPTH_PAGE.fontSora,
  fontSize: DEPTH_PAGE.type.body,
  fontWeight: 600,
  color: 'var(--text)',
  margin: `0 0 ${DEPTH_PAGE.innerGap}px`,
}

export const depthFieldLabel: CSSProperties = {
  display: 'block',
  fontFamily: DEPTH_PAGE.fontUi,
  fontSize: DEPTH_PAGE.type.label,
  fontWeight: 500,
  color: 'var(--text-muted)',
  marginBottom: 6,
  textTransform: 'none',
  letterSpacing: 'normal',
}

export const depthInput: CSSProperties = {
  width: '100%',
  minHeight: 40,
  padding: '8px 12px',
  background: 'var(--surface-2)',
  border: '1px solid var(--border)',
  borderRadius: DEPTH_PAGE.radiusCard,
  color: 'var(--text)',
  fontFamily: DEPTH_PAGE.fontUi,
  fontSize: DEPTH_PAGE.type.btn,
  outline: 'none',
  boxSizing: 'border-box',
}

export const depthArtistLinkInput: CSSProperties = {
  ...depthInput,
  minHeight: 36,
  padding: '6px 10px',
  fontSize: DEPTH_PAGE.type.label,
}

export const depthRowGroup: CSSProperties = {
  borderRadius: DEPTH_PAGE.radiusCard,
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  overflow: 'hidden',
  marginBottom: DEPTH_PAGE.sectionGap,
}

export const depthRow: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  minHeight: 'var(--margo-touch-min)',
  padding: `10px ${DEPTH_PAGE.padX}px`,
  borderBottom: '1px solid var(--border)',
  fontFamily: DEPTH_PAGE.fontUi,
  fontSize: DEPTH_PAGE.type.btn,
  color: 'var(--text)',
}