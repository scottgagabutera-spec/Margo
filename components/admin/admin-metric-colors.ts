import type { CSSProperties } from 'react'

/** Red only for operator attention queues. */
export function metricValueColor(kind: 'neutral' | 'action' | 'positive'): string {
  if (kind === 'action') return '#ff6060'
  if (kind === 'positive') return '#4ade80'
  return 'var(--text)'
}

export function adminBadgeStyle(
  tone: 'action' | 'neutral',
  hiddenWhenZero: number,
): CSSProperties | null {
  if (hiddenWhenZero <= 0) return null
  if (tone === 'action') {
    return {
      flexShrink: 0,
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      padding: '0 7px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
      fontSize: '0.65rem',
      fontWeight: 700,
      color: '#ff6060',
      background: 'rgba(255,96,96,0.12)',
      border: '1px solid rgba(255,96,96,0.35)',
    }
  }
  return {
    flexShrink: 0,
    fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
    fontSize: '0.72rem',
    color: 'rgba(255,255,255,0.4)',
  }
}

export const centeredStatBlock: CSSProperties = {
  textAlign: 'center',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
}