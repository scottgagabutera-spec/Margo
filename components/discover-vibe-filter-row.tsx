'use client'

import { DISCOVER_VIBES, discoverVibeColor } from '@/lib/discover-vibes'
import { UI_FONT } from '@/lib/fonts'
import { SearchNavLink } from '@/components/hub-menu'

export function DiscoverVibeFilterRow({
  selected,
  onSelect,
  mobileSearchInPill = false,
}: {
  selected: string
  onSelect: (v: string) => void
  /** Mobile Discover: search on the right edge of the vibe pill (not in the logo row). */
  mobileSearchInPill?: boolean
}) {
  return (
    <div
      data-discover-vibe-row
      className="margo-discover-vibe-row margo-mobile-chrome-hideable margo-mobile-chrome-chips"
      style={{ display: 'flex' }}
    >
      <div
        className="margo-discover-vibe-row__scroll"
        style={{ scrollbarWidth: 'none' }}
      >
      {DISCOVER_VIBES.map(vibe => {
        const active = selected === vibe
        const color = vibe === 'ALL' ? 'var(--text-secondary)' : discoverVibeColor(vibe)
        return (
          <button
            key={vibe}
            type="button"
            data-vibe-chip={vibe}
            className={`margo-btn margo-btn--chip margo-discover-vibe-chip${active ? ' margo-discover-vibe-chip--active' : ''}`}
            aria-pressed={active}
            onClick={() => onSelect(vibe)}
            style={{
              flexShrink: 0,
              fontFamily: UI_FONT,
              borderColor: active ? 'var(--border-hi)' : color,
              color: active ? 'var(--text)' : color,
            }}
          >
            {vibe === 'ALL' ? 'All' : vibe.charAt(0) + vibe.slice(1).toLowerCase()}
          </button>
        )
      })}
      </div>
      {mobileSearchInPill ? (
        <div className="margo-discover-vibe-row__search">
          <SearchNavLink compact />
        </div>
      ) : null}
    </div>
  )
}
