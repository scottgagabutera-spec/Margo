import type { OverviewData } from '@/components/admin/admin-overview-types'

export type AdminNavKey = 'home' | 'founding' | 'artists' | 'posts' | 'catalog' | 'reports'

export type AdminNavItem = {
  key: AdminNavKey
  href: string
  label: string
  purpose: string
  badgeFromOverview?: (data: OverviewData) => number | null
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    key: 'home',
    href: '/admin',
    label: 'Overview',
    purpose: 'Queues and platform counts',
  },
  {
    key: 'founding',
    href: '/admin/founding',
    label: 'Founding',
    purpose: 'Founding Creators program',
  },
  {
    key: 'artists',
    href: '/admin/artists',
    label: 'Artists',
    purpose: 'Applications and moderation',
    badgeFromOverview: (d) => (d.pendingArtistApps > 0 ? d.pendingArtistApps : null),
  },
  {
    key: 'posts',
    href: '/admin/posts',
    label: 'Posts',
    purpose: 'Feed posts and lyric backs',
    badgeFromOverview: (d) => (d.flaggedPosts > 0 ? d.flaggedPosts : null),
  },
  {
    key: 'catalog',
    href: '/admin/catalog',
    label: 'Catalog',
    purpose: 'Studio songs (read-only)',
  },
  {
    key: 'reports',
    href: '/admin/reports',
    label: 'Reports',
    purpose: 'Post and profile reports',
    badgeFromOverview: (d) => (d.pendingReports > 0 ? d.pendingReports : null),
  },
]

const LEGACY_SECTION_MAP: Record<string, string> = {
  overview: '/admin',
  posts: '/admin/posts',
  catalog: '/admin/catalog',
  artists: '/admin/artists',
  reports: '/admin/reports',
  featured: '/admin',
}

export function legacyAdminSectionRedirect(section: string | null): string | null {
  if (!section) return null
  return LEGACY_SECTION_MAP[section] ?? null
}