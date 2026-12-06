'use client'

import { UI_FONT } from '@/lib/fonts'
import type { DiscoverArtistsSort } from '@/lib/discovery/list-discover-artists'

const OPTIONS: { value: DiscoverArtistsSort; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'az', label: 'A–Z' },
  { value: 'newest', label: 'Newest' },
]

export function DiscoverArtistsSortSwitch({
  value,
  onChange,
}: {
  value: DiscoverArtistsSort
  onChange: (next: DiscoverArtistsSort) => void
}) {
  return (
    <div
      role="group"
      aria-label="Sort artists"
      data-discover-artists-sort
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