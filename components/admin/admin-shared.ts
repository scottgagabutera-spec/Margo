'use client'

import type { CSSProperties } from 'react'

export async function adminFetch(input: string, init?: RequestInit) {
  const headers = new Headers(init?.headers)
  if (!headers.has('Content-Type') && init?.body) headers.set('Content-Type', 'application/json')
  if (typeof window !== 'undefined') {
    try {
      if (new URLSearchParams(window.location.search).get('perf') === '1') {
        headers.set('x-margo-perf', '1')
      }
    } catch {
      /* ignore */
    }
  }
  return fetch(input, { ...init, credentials: 'include', headers })
}

export const ADMIN_PAGE_BG: CSSProperties = {
  minHeight: '100vh',
  background: [
    'radial-gradient(ellipse 85% 50% at 50% -8%, var(--gold-glow), transparent 58%)',
    'linear-gradient(180deg, var(--gold-faint) 0%, transparent 32%)',
    'linear-gradient(165deg, var(--surface-2) 0%, var(--bg) 38%, var(--surface) 72%, var(--bg) 100%)',
  ].join(', '),
}

export const adminStyles = {
  input: {
    width: '100%',
    padding: '10px 14px',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '10px',
    color: 'var(--text)',
    fontFamily: 'var(--font-lora), serif',
    fontSize: '0.85rem',
    outline: 'none',
    boxSizing: 'border-box' as const,
  },
  label: {
    display: 'block',
    fontFamily: 'var(--font-lora), serif',
    fontSize: '0.55rem',
    color: 'rgba(255,255,255,0.4)',
    textTransform: 'uppercase' as const,
    letterSpacing: '1.5px',
    marginBottom: '6px',
  },
  btn: {
    padding: '10px 20px',
    background: 'var(--gold)',
    color: 'var(--bg)',
    border: 'none',
    borderRadius: '10px',
    fontFamily: 'var(--font-lora), serif',
    fontWeight: 700,
    fontSize: '0.6rem',
    letterSpacing: '1px',
    textTransform: 'uppercase' as const,
    cursor: 'pointer',
  },
  ghostBtn: {
    padding: '8px 16px',
    background: 'transparent',
    color: 'rgba(255,255,255,0.4)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '8px',
    fontFamily: 'var(--font-lora), serif',
    fontSize: '0.55rem',
    letterSpacing: '1px',
    textTransform: 'uppercase' as const,
    cursor: 'pointer',
  },
  dangerBtn: {
    padding: '8px 16px',
    background: 'transparent',
    color: '#ff6060',
    border: '1px solid rgba(255,96,96,0.3)',
    borderRadius: '8px',
    fontFamily: 'var(--font-lora), serif',
    fontSize: '0.55rem',
    letterSpacing: '1px',
    textTransform: 'uppercase' as const,
    cursor: 'pointer',
  },
  card: {
    background: 'rgba(255,255,255,0.02)',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '14px',
    padding: '16px',
    marginBottom: '10px',
  },
}