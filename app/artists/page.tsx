'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { DiscoverViewMoreShell } from '@/components/discover-view-more-shell'
import { DiscoverBatchedGrid } from '@/components/discover-batched-grid'
import { DiscoverArtistsSortSwitch } from '@/components/discover-artists-sort-switch'
import { createClient } from '@/lib/supabase/client'
import { ArtistBadge, type ArtistStatus } from '@/components/artist-badge'
import { DISCOVER_VM_BATCH } from '@/lib/discover-view-more-layout'
import type { ArtistRow } from '@/lib/discover-view-more-logic'
import { UI_FONT } from '@/lib/fonts'
import {
  peekArtistsCatalogCache,
  writeArtistsCatalogCache,
} from '@/lib/artists-catalog-cache'
import {
  fetchDiscoverArtistsPage,
  type DiscoverArtistsKeysetCursor,
  type DiscoverArtistsSort,
} from '@/lib/discovery/list-discover-artists'

const supabase = createClient()

function ArtistCatalogTile({ artist, songCount }: { artist: ArtistRow; songCount: number }) {
  const name = artist.displayName || artist.username || '?'
  return (
    <Link
      href={`/profile/${artist.username || ''}`}
      style={{ textDecoration: 'none', display: 'block', textAlign: 'center', minWidth: 0 }}
    >
      <div
        style={{
          width: '100%',
          aspectRatio: '1',
          borderRadius: '12px',
          overflow: 'hidden',
          marginBottom: '10px',
          border: '1px solid rgba(232,197,71,0.25)',
          background: 'linear-gradient(135deg, rgba(232,197,71,0.2), rgba(232,197,71,0.05))',
        }}
      >
        {artist.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={artist.avatarUrl}
            alt=""
            loading="lazy"
            width={120}
            height={120}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontFamily: UI_FONT, fontSize: '1.1rem', fontWeight: 700, color: 'var(--gold)' }}>
              {name.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
      </div>
      <p style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '4px',
        fontFamily: UI_FONT,
        fontSize: '0.75rem',
        fontWeight: 500,
        color: 'var(--text)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        margin: '0 0 2px',
      }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
        <ArtistBadge isArtist artistStatus={artist.artistStatus as ArtistStatus} size={11} />
      </p>
      {songCount > 0 ? (
        <p style={{
          fontFamily: UI_FONT,
          fontSize: '0.75rem',
          color: 'var(--text-muted)',
          letterSpacing: '0.5px',
          textTransform: 'uppercase',
          margin: 0,
        }}>
          {songCount} {songCount === 1 ? 'song' : 'songs'}
        </p>
      ) : null}
    </Link>
  )
}

export default function ArtistsCatalogPage() {
  const cached = peekArtistsCatalogCache()
  const [sort, setSort] = useState<DiscoverArtistsSort>(cached?.sort ?? 'default')
  const [artists, setArtists] = useState<ArtistRow[]>(cached?.artists ?? [])
  const [songCountByProfileId, setSongCountByProfileId] = useState<Map<string, number>>(
    () => cached?.songCountByProfileId ?? new Map(),
  )
  const [loading, setLoading] = useState(!(cached?.artists && cached.artists.length > 0))
  const cursorRef = useRef<DiscoverArtistsKeysetCursor | null>(null)
  const [hasMore, setHasMore] = useState(true)
  const hasMoreRef = useRef(true)
  const loadInflightRef = useRef(false)

  const syncCounts = useCallback((rows: ArtistRow[]) => {
    const counts = new Map<string, number>()
    for (const a of rows) {
      counts.set(a.id, a.liveSongCount ?? 0)
    }
    return counts
  }, [])

  const loadPage = useCallback(async (append: boolean, sortMode: DiscoverArtistsSort) => {
    if (loadInflightRef.current) return
    if (append && !hasMoreRef.current) return
    loadInflightRef.current = true
    if (!append) setLoading(true)
    try {
      const page = await fetchDiscoverArtistsPage(supabase, {
        sort: sortMode,
        pageSize: DISCOVER_VM_BATCH.artists,
        cursor: append ? cursorRef.current : null,
      })
      const more = page.nextCursor != null
      hasMoreRef.current = more
      setHasMore(more)
      cursorRef.current = page.nextCursor
      const mapped: ArtistRow[] = page.artists.map((a) => ({
        id: a.id,
        username: a.username,
        displayName: a.displayName,
        avatarUrl: a.avatarUrl,
        artistStatus: a.artistStatus,
        liveSongCount: a.liveSongCount,
      }))
      setArtists((prev) => {
        const merged = append
          ? [...prev, ...mapped.filter((m) => !prev.some((p) => p.id === m.id))]
          : mapped
        const counts = syncCounts(merged)
        setSongCountByProfileId(counts)
        writeArtistsCatalogCache({
          artists: merged,
          songCountByProfileId: counts,
          sort: sortMode,
        })
        return merged
      })
    } catch (e) {
      console.error('Failed to load artists:', e)
    } finally {
      loadInflightRef.current = false
      setLoading(false)
    }
  }, [syncCounts])

  useEffect(() => {
    if (cached?.artists && cached.artists.length > 0 && cached.sort === sort) return
    cursorRef.current = null
    hasMoreRef.current = true
    setHasMore(true)
    void loadPage(false, sort)
  }, [sort, cached?.artists, cached?.sort, loadPage])

  const loadMore = useCallback(() => {
    void loadPage(true, sort)
  }, [loadPage, sort])

  const resetKey = `${sort}:${artists.length}`

  return (
    <DiscoverViewMoreShell
      title="Artists"
      gridKind="artists"
      titleRowEnd={<DiscoverArtistsSortSwitch value={sort} onChange={setSort} />}
    >
      <DiscoverBatchedGrid
        kind="artists"
        items={artists}
        batchSize={DISCOVER_VM_BATCH.artists}
        resetKey={resetKey}
        loading={loading}
        skeletonCount={DISCOVER_VM_BATCH.artists}
        getKey={a => a.id}
        emptyMessage="Nothing here yet."
        onAtEnd={hasMore ? loadMore : undefined}
        renderItem={artist => (
          <ArtistCatalogTile
            artist={artist}
            songCount={songCountByProfileId.get(artist.id) || artist.liveSongCount || 0}
          />
        )}
      />
    </DiscoverViewMoreShell>
  )
}