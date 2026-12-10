'use client'
import { useState, useEffect, useCallback } from 'react'
import { adminFetch, adminStyles as S } from '@/components/admin/admin-shared'

interface CatalogSong {
  id: string
  title: string
  artistDisplayName: string
  status: string
  artworkUrl: string | null
  audioUrl: string | null
  ownerProfileId: string | null
  ownerUsername: string | null
  ownerDisplayName: string | null
  artistStatus: string | null
  createdAt: string | null
}

export function AdminCatalogSection() {
  const [songs, setSongs] = useState<CatalogSong[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'processing' | 'live' | 'coming_soon' | 'hidden'>('all')
  const [artistStatusFilter, setArtistStatusFilter] = useState<'all' | 'active' | 'warned' | 'frozen' | 'removed'>('all')
  const [ownerQuery, setOwnerQuery] = useState('')
  const [titleQuery, setTitleQuery] = useState('')
  const [expandedSong, setExpandedSong] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await adminFetch('/api/admin/catalog-songs')
        const body = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(body.error || ('HTTP ' + res.status))
        if (!cancelled) setSongs(Array.isArray(body.songs) ? body.songs : [])
      } catch (e: any) {
        if (!cancelled) {
          setError(e.message || 'Failed to load catalog')
          setSongs([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  const toggleExpand = (id: string) => {
    setExpandedSong(prev => (prev === id ? null : id))
  }

  const filtered = songs.filter(s => {
    if (statusFilter !== 'all' && s.status !== statusFilter) return false
    if (artistStatusFilter !== 'all' && (s.artistStatus || '') !== artistStatusFilter) return false
    if (titleQuery.trim()) {
      const q = titleQuery.toLowerCase()
      if (!(s.title || '').toLowerCase().includes(q)) return false
    }
    if (ownerQuery.trim()) {
      const q = ownerQuery.toLowerCase()
      const hay = [
        s.ownerUsername,
        s.ownerDisplayName,
        s.artistDisplayName,
      ].filter(Boolean).join(' ').toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  const chip = (active: boolean) => ({
    ...S.ghostBtn,
    fontFamily: 'var(--font-lora), serif',
    fontSize: '0.6rem',
    textTransform: 'uppercase' as const,
    letterSpacing: '1.5px',
    borderBottom: active ? '1px solid var(--gold)' : '1px solid transparent',
    color: active ? 'var(--gold)' : 'rgba(255,255,255,0.35)',
    borderRadius: 0,
    padding: '4px 12px',
  })

  const statusColor = (status: string) => {
    if (status === 'live') return 'var(--gold)'
    if (status === 'hidden') return '#ff6060'
    if (status === 'processing') return '#7B9FFF'
    if (status === 'coming_soon') return '#ffc847'
    return 'rgba(255,255,255,0.4)'
  }

  const artistStatusColor = (st: string | null) => {
    if (st === 'active') return 'rgba(255,255,255,0.35)'
    if (st === 'warned') return '#ffc847'
    if (st === 'frozen') return '#7B9FFF'
    if (st === 'removed') return '#ff6060'
    return 'rgba(255,255,255,0.25)'
  }

  return (
    <div>
      <input
        type="text"
        value={titleQuery}
        onChange={e => setTitleQuery(e.target.value)}
        placeholder="Search song title…"
        style={{ ...S.input, marginBottom: '10px' }}
      />
      <input
        type="text"
        value={ownerQuery}
        onChange={e => setOwnerQuery(e.target.value)}
        placeholder="Filter by artist / owner (username, display name, or stage name)…"
        style={{ ...S.input, marginBottom: '14px' }}
      />

      <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: '8px' }}>Song status</p>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
        {(['all', 'draft', 'processing', 'live', 'coming_soon', 'hidden'] as const).map(f => (
          <button key={f} type="button" onClick={() => setStatusFilter(f)} style={chip(statusFilter === f)}>{f}</button>
        ))}
      </div>

      <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: '8px' }}>Artist status</p>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        {(['all', 'active', 'warned', 'frozen', 'removed'] as const).map(f => (
          <button key={f} type="button" onClick={() => setArtistStatusFilter(f)} style={chip(artistStatusFilter === f)}>{f}</button>
        ))}
      </div>

      <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.6rem', color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '12px' }}>
        {loading ? '…' : filtered.length + ' of ' + songs.length + ' songs'}
      </p>

      {loading ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.3)', textAlign: 'center', padding: '24px' }}>Loading catalog…</p>
      ) : error ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: '#ff6060', fontSize: '0.75rem', padding: '12px 0' }}>{error}</p>
      ) : filtered.length === 0 ? (
        <p style={{ fontFamily: 'var(--font-lora), serif', color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem', padding: '12px 0' }}>No songs match these filters.</p>
      ) : (
        filtered.map(song => {
          const owner = song.ownerDisplayName || song.ownerUsername || 'unknown'
          const at = song.ownerUsername ? '@' + song.ownerUsername : null
          const isExpanded = expandedSong === song.id
          return (
            <div
              key={song.id}
              style={{
                ...S.card,
                opacity: song.status === 'hidden' ? 0.45 : 1,
                marginBottom: '10px',
                cursor: 'pointer',
              }}
              onClick={() => toggleExpand(song.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  toggleExpand(song.id)
                }
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
                  {song.artworkUrl ? (
                    <img
                      src={song.artworkUrl}
                      alt=""
                      style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', flexShrink: 0, background: 'rgba(255,255,255,0.04)' }}
                    />
                  ) : (
                    <div style={{ width: 48, height: 48, borderRadius: 8, flexShrink: 0, background: 'rgba(255,255,255,0.04)' }} />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.95rem', color: 'var(--text)', marginBottom: '4px' }}>
                      {song.title}
                    </p>
                    <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.6rem', color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>
                      {song.artistDisplayName}
                      {!isExpanded && (
                        <>
                          {' · '}
                          {owner}
                          {at ? ' · ' + at : ''}
                        </>
                      )}
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{
                        fontFamily: 'var(--font-lora), serif', fontSize: '0.5rem', fontWeight: 700,
                        textTransform: 'uppercase', letterSpacing: '1.5px',
                        color: statusColor(song.status),
                        border: '1px solid rgba(255,255,255,0.15)',
                        borderRadius: '6px', padding: '2px 8px',
                      }}>{song.status}</span>
                      <span style={{
                        fontFamily: 'var(--font-lora), serif', fontSize: '0.5rem', fontWeight: 700,
                        textTransform: 'uppercase', letterSpacing: '1.5px',
                        color: artistStatusColor(song.artistStatus),
                        border: '1px solid rgba(255,255,255,0.15)',
                        borderRadius: '6px', padding: '2px 8px',
                      }}>{song.artistStatus || 'no status'}</span>
                      {!isExpanded && song.audioUrl && (
                        <span style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.5rem', color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '1px' }}>audio</span>
                      )}
                    </div>
                  </div>
                </div>
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  aria-hidden
                  style={{
                    flexShrink: 0,
                    marginTop: 4,
                    transform: isExpanded ? 'rotate(90deg)' : 'none',
                    transition: 'transform 150ms ease',
                  }}
                >
                  <path d="M4 2L8 6L4 10" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              {isExpanded && (
                <div onClick={(e) => e.stopPropagation()} style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                  <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.6rem', color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px', lineHeight: 1.6 }}>
                    Owner: {owner}{at ? ' · ' + at : ''}
                  </p>
                  <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.28)', letterSpacing: '0.5px', marginBottom: '6px', wordBreak: 'break-all' }}>
                    Song id: {song.id}
                  </p>
                  {song.ownerProfileId && (
                    <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.28)', letterSpacing: '0.5px', marginBottom: '6px', wordBreak: 'break-all' }}>
                      Owner profile: {song.ownerProfileId}
                    </p>
                  )}
                  {song.createdAt && (
                    <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.28)', letterSpacing: '0.5px', marginBottom: '10px' }}>
                      Created: {new Date(song.createdAt).toLocaleString()}
                    </p>
                  )}
                  {song.audioUrl ? (
                    <a
                      href={song.audioUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.6rem', color: 'var(--gold)', textDecoration: 'none', textTransform: 'uppercase', letterSpacing: '1px' }}
                    >
                      Open audio URL
                    </a>
                  ) : (
                    <p style={{ fontFamily: 'var(--font-lora), serif', fontSize: '0.55rem', color: 'rgba(255,255,255,0.25)', fontStyle: 'italic' }}>
                      No audio URL
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}
