import type { AdminOperatorCounts } from '@/lib/admin-operator-counts'
import { formatAdminCount } from '@/components/admin/admin-ui-kit'

export type AdminNavKey = 'launcher' | 'home' | 'founding' | 'artists' | 'posts' | 'catalog' | 'reports'

export type AdminNavBadge =
  | { kind: 'pill'; value: number; tone: 'action' }
  | { kind: 'caption'; text: string }
  | null

export type AdminNavItem = {
  key: AdminNavKey
  href: string
  label: string
  purpose: string
  badgeFromCounts?: (data: AdminOperatorCounts) => AdminNavBadge
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    key: 'launcher',
    href: '/admin',
    label: 'Home',
    purpose: 'Sections and quick queues',
  },
  {
    key: 'home',
    href: '/admin/overview',
    label: 'Overview',
    purpose: 'Needs attention and platform counts',
  },
  {
    key: 'founding',
    href: '/admin/founding',
    label: 'Founding',
    purpose: 'Members and activation',
    badgeFromCounts: (c) =>
      (c.founding_enrolled ?? 0) > 0
        ? { kind: 'caption', text: `${formatAdminCount(c.founding_enrolled)} members` }
        : null,
  },
  {
    key: 'artists',
    href: '/admin/artists?filter=pending',
    label: 'Artists',
    purpose: 'Applications and moderation',
    badgeFromCounts: (c) =>
      (c.pending_artist_applications ?? 0) > 0
        ? { kind: 'pill', value: c.pending_artist_applications ?? 0, tone: 'action' }
        : null,
  },
  {
    key: 'posts',
    href: '/admin/posts?filter=flagged',
    label: 'Posts',
    purpose: 'Feed posts and lyric backs',
    badgeFromCounts: (c) =>
      (c.posts_flagged_top_level ?? 0) > 0
        ? { kind: 'caption', text: `${formatAdminCount(c.posts_flagged_top_level)} flagged` }
        : null,
  },
  {
    key: 'catalog',
    href: '/admin/catalog',
    label: 'Catalog',
    purpose: 'Studio songs, read only',
    badgeFromCounts: (c) =>
      c.songs_live != null && c.songs_live > 0
        ? { kind: 'caption', text: `${formatAdminCount(c.songs_live)} songs` }
        : null,
  },
  {
    key: 'reports',
    href: '/admin/reports?filter=pending',
    label: 'Reports',
    purpose: 'Post and profile reports',
    badgeFromCounts: (c) =>
      (c.pending_reports_total ?? 0) > 0
        ? { kind: 'pill', value: c.pending_reports_total ?? 0, tone: 'action' }
        : null,
  },
]

const LEGACY_SECTION_MAP: Record<string, string> = {
  overview: '/admin/overview',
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