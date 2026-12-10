export interface OverviewGrowthData {
  signupsTotal: number
  postsActive: number
  postsAll: number
  lyricBacksActive: number
  lyricBacksAll: number
  signupsByDay: { date: string; count: number }[]
  windowDays: number
  timezone: string
}

export interface OverviewData {
  pendingReports: number
  pendingArtistApps: number
  flaggedPosts: number
  hiddenPosts: number
  liveSongs: number
  approvedArtists: number
  artistsNeedingAttention: number
  featuredStatus: 'live' | 'incomplete'
  growth: OverviewGrowthData
}

export function parseGrowthPayload(raw: unknown): OverviewGrowthData | null {
  if (!raw || typeof raw !== 'object') return null
  const g = raw as Record<string, unknown>
  const nums = [
    'signupsTotal',
    'postsActive',
    'postsAll',
    'lyricBacksActive',
    'lyricBacksAll',
    'windowDays',
  ] as const
  for (const k of nums) {
    if (typeof g[k] !== 'number') return null
  }
  if (typeof g.timezone !== 'string') return null
  if (!Array.isArray(g.signupsByDay)) return null
  const signupsByDay: { date: string; count: number }[] = []
  for (const row of g.signupsByDay) {
    if (!row || typeof row !== 'object') return null
    const r = row as Record<string, unknown>
    if (typeof r.date !== 'string' || typeof r.count !== 'number') return null
    signupsByDay.push({ date: r.date, count: r.count })
  }
  return {
    signupsTotal: g.signupsTotal as number,
    postsActive: g.postsActive as number,
    postsAll: g.postsAll as number,
    lyricBacksActive: g.lyricBacksActive as number,
    lyricBacksAll: g.lyricBacksAll as number,
    signupsByDay,
    windowDays: g.windowDays as number,
    timezone: g.timezone as string,
  }
}

export function parseOverviewPayload(raw: unknown): OverviewData | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const featured = o.featuredStatus
  if (featured !== 'live' && featured !== 'incomplete') return null
  const growth = parseGrowthPayload(o.growth)
  if (!growth) return null
  const nums = [
    'pendingReports',
    'pendingArtistApps',
    'flaggedPosts',
    'hiddenPosts',
    'liveSongs',
    'approvedArtists',
    'artistsNeedingAttention',
  ] as const
  for (const k of nums) {
    if (typeof o[k] !== 'number') return null
  }
  return {
    pendingReports: o.pendingReports as number,
    pendingArtistApps: o.pendingArtistApps as number,
    flaggedPosts: o.flaggedPosts as number,
    hiddenPosts: o.hiddenPosts as number,
    liveSongs: o.liveSongs as number,
    approvedArtists: o.approvedArtists as number,
    artistsNeedingAttention: o.artistsNeedingAttention as number,
    featuredStatus: featured,
    growth,
  }
}