'use client'

import { UI_FONT } from '@/lib/fonts'
import type { DiscoverResonanceSort } from '@/lib/discovery/list-discover-resonance'

const OPTIONS: { value: DiscoverResonanceSort; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'top', label: 'Top' },
  { value: 'newest', label: 'Newest' },
]

export function DiscoverResonanceSortSwitch({
  value,
  onChange,
}: {
  value: DiscoverResonanceSort
  onChange: (next: DiscoverResonanceSort) => void
}) {
  return (
    <div
      role="group"
      aria-label="Sort resonance"
      data-discover-resonance-sort
      style={{
        display: 'inline-flex',
        padding: '2px',
        borderRadius: '8px',
        border: '1px solid var(--border-hi)',
        background: 'var(--surface)',
        gap: '2px',
      }}
    >
      {OPTIONS.map(opt => {
        const active = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            data-sort={opt.value}
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            style={{
              padding: '5px 10px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontFamily: UI_FONT,
              fontSize: '0.75rem',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              background: active ? 'var(--gold)' : 'transparent',
              color: active ? 'var(--bg)' : 'var(--text-secondary)',
            }}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}