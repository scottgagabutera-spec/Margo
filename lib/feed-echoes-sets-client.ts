export const FEED_ECHOES_SETS_STALE_MS = 90_000

export type FeedEchoSetCard = {
  id: string
  title: string
  isActive: boolean
  answerCount: number
  avatarUrls: string[]
  latestAnswer?: {
    displayName: string
    username?: string
    timeLabel: string
    payload: import('@/lib/echoes/types').EchoSongPayload
  } | null
}

type SetsCache = {
  sets: FeedEchoSetCard[]
  loadedAt: number
}

let setsCache: SetsCache | null = null
let inflight: Promise<FeedEchoSetCard[]> | null = null

export function clearFeedEchoesSetsCache(): void {
  setsCache = null
  inflight = null
}

export function readFeedEchoesSetsCache(): SetsCache | null {
  return setsCache
}

async function fetchSets(): Promise<FeedEchoSetCard[]> {
  const res = await fetch('/api/echoes/sets')
  if (!res.ok) throw new Error(`echoes_sets_${res.status}`)
  const data = (await res.json()) as { sets?: FeedEchoSetCard[] }
  return data.sets || []
}

export async function loadFeedEchoesSets(options?: {
  force?: boolean
}): Promise<FeedEchoSetCard[]> {
  if (!options?.force && setsCache) {
    const age = Date.now() - setsCache.loadedAt
    if (age < FEED_ECHOES_SETS_STALE_MS) {
      return setsCache.sets
    }
  }

  if (inflight) return inflight

  inflight = (async () => {
    try {
      const sets = await fetchSets()
      setsCache = { sets, loadedAt: Date.now() }
      return sets
    } finally {
      inflight = null
    }
  })()

  return inflight
}

/** Stale-while-revalidate: returns cache immediately when present; refreshes in background. */
export function readFeedEchoesSetsWithRevalidate(
  onUpdate: (sets: FeedEchoSetCard[]) => void,
): FeedEchoSetCard[] | null {
  if (!setsCache) return null
  const age = Date.now() - setsCache.loadedAt
  if (age >= FEED_ECHOES_SETS_STALE_MS) {
    void loadFeedEchoesSets({ force: true })
      .then(onUpdate)
      .catch(() => {
        /* keep stale */
      })
  }
  return setsCache.sets
}

export function prefetchFeedEchoesSets(): void {
  if (setsCache && Date.now() - setsCache.loadedAt < FEED_ECHOES_SETS_STALE_MS) return
  if (inflight) return
  void loadFeedEchoesSets().catch(() => {
    /* prefetch best-effort */
  })
}