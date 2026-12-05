'use client'

import { useRef, useState } from 'react'
import type { ArtistLinkKey } from '@/lib/artist-links'
import type { ArtistApplicationLinks } from '@/lib/artist-music-group'
import { MargoMenuSheet } from '@/components/margo-menu-sheet'
import type { MargoMenuSheetRow } from '@/lib/margo-menu-sheet-types'
import { ARTIST_LINK_FIELDS } from '@/lib/artist-links'
import { AppleMusicIcon, AudiomackIcon, BoomplayIcon, InstagramIcon, LinktreeIcon, SoundCloudIcon, SpotifyIcon, TikTokIcon, XIcon, YouTubeIcon } from '@/components/icons'
import type { ComponentType } from 'react'
import type { MargoIconProps } from '@/components/icons/icon-props'

const ICONS: Record<ArtistLinkKey, ComponentType<MargoIconProps>> = {
  instagram: InstagramIcon,
  tiktok: TikTokIcon,
  youtube: YouTubeIcon,
  x: XIcon,
  spotify: SpotifyIcon,
  appleMusic: AppleMusicIcon,
  soundcloud: SoundCloudIcon,
  audiomack: AudiomackIcon,
  boomplay: BoomplayIcon,
  linktree: LinktreeIcon,
}

const DISPLAY_ORDER: ArtistLinkKey[] = [
  'spotify',
  'appleMusic',
  'youtube',
  'instagram',
  'tiktok',
  'x',
  'soundcloud',
  'audiomack',
  'boomplay',
  'linktree',
]

const VISIBLE_MAX = 5

export function ProfileLinksRow({ links }: { links: ArtistApplicationLinks | null | undefined }) {
  const chipRef = useRef<HTMLButtonElement>(null)
  const [moreOpen, setMoreOpen] = useState(false)

  const items = DISPLAY_ORDER.flatMap((key) => {
    const href = links?.[key]
    if (!href) return []
    const field = ARTIST_LINK_FIELDS.find((f) => f.key === key)
    return field ? [{ ...field, href }] : []
  })

  if (items.length === 0) return null

  const visible = items.slice(0, VISIBLE_MAX)
  const overflow = items.slice(VISIBLE_MAX)
  const overflowCount = overflow.length

  const moreRows: MargoMenuSheetRow[] = overflow.map((item) => ({
    id: item.key,
    label: item.label,
    href: item.href,
    onSelect: () => {},
  }))

  return (
    <div className="margo-profile-links-row">
      {visible.map((item) => {
        const Icon = ICONS[item.key]
        return (
          <a
            key={item.key}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.label}
            className="margo-profile-links-row__link"
          >
            <Icon size={24} color="var(--text-secondary)" />
          </a>
        )
      })}
      {overflowCount > 0 ? (
        <>
          <button
            ref={chipRef}
            type="button"
            className="margo-profile-links-row__more"
            aria-label={`${overflowCount} more links`}
            onClick={() => setMoreOpen(true)}
          >
            +{overflowCount}
          </button>
          <MargoMenuSheet
            variant="menu"
            presentation="popover"
            open={moreOpen}
            onOpenChange={setMoreOpen}
            rows={moreRows}
            anchorRef={chipRef}
            returnFocusRef={chipRef}
          />
        </>
      ) : null}
    </div>
  )
}