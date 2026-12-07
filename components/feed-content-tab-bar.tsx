'use client'

import { useEffect, useRef } from 'react'
import type { FeedContentTab } from '@/lib/feed-content-tab'
import { useTapAck } from '@/hooks/use-tap-ack'
import { SearchNavLink } from '@/components/hub-menu'

type Props = {
  active: FeedContentTab
  onChange: (tab: FeedContentTab) => void
  onPaintTab?: (tab: FeedContentTab) => void
  /** When false, Shorts tab is visible but shows empty state when selected. */
  shortsAvailable?: boolean
}

const TABS: { id: FeedContentTab; label: string }[] = [
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'memories', label: 'Memories' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'echoes', label: 'Echoes' },
]

export function FeedContentTabBar({ active, onChange, onPaintTab, shortsAvailable = true }: Props) {
  const { ack, isAcked } = useTapAck()
  const scrollRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Partial<Record<FeedContentTab, HTMLButtonElement>>>({})

  useEffect(() => {
    const el = tabRefs.current[active]
    const scroller = scrollRef.current
    if (!el || !scroller) return
    const elLeft = el.offsetLeft
    const elWidth = el.offsetWidth
    const viewLeft = scroller.scrollLeft
    const viewWidth = scroller.clientWidth
    const pad = 12
    if (elLeft < viewLeft + pad) {
      scroller.scrollTo({ left: Math.max(0, elLeft - pad), behavior: 'smooth' })
    } else if (elLeft + elWidth > viewLeft + viewWidth - pad) {
      scroller.scrollTo({
        left: elLeft + elWidth - viewWidth + pad,
        behavior: 'smooth',
      })
    }
  }, [active])

  const tabProps = (tab: FeedContentTab) => ({
    ref: (node: HTMLButtonElement | null) => {
      if (node) tabRefs.current[tab] = node
    },
    'data-margo-acked': isAcked(tab) && active !== tab ? 1 : undefined,
    onPointerDown: () => {
      onPaintTab?.(tab)
      ack(tab)
    },
    onClick: () => onChange(tab),
  })

  return (
    <div className="margo-feed-content-tab-bar" role="presentation">
      <div
        ref={scrollRef}
        className="margo-feed-content-tab-bar__scroll"
        role="tablist"
        aria-label="Feed content"
      >
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active === id}
            className={[
              'margo-feed-content-tab',
              active === id ? 'margo-feed-content-tab--active' : '',
              id === 'lyrics' ? 'margo-feed-content-tab--lyrics' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            {...tabProps(id)}
          >
            {id === 'lyrics' && active === 'lyrics' ? (
              <span className="margo-feed-content-tab__lyrics-dot" aria-hidden />
            ) : null}
            <span className="margo-feed-content-tab__label">{label}</span>
          </button>
        ))}
        {!shortsAvailable ? (
          <span className="margo-sr-only">Shorts catalog below minimum — empty state when opened</span>
        ) : null}
      </div>
      <div className="margo-feed-content-tab-bar__search">
        <SearchNavLink compact />
      </div>
    </div>
  )
}