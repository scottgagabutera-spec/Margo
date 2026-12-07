'use client'

import type { FeedTabDebugSnapshot } from '@/lib/feed-tab-debug'

export function FeedTabDebugPanel({ snapshot }: { snapshot: FeedTabDebugSnapshot }) {
  return (
    <div
      style={{
        position: 'fixed',
        left: 8,
        right: 8,
        bottom: 'calc(var(--margo-tab-bar-height, 56px) + 8px)',
        zIndex: 9999,
        maxHeight: '38vh',
        overflow: 'auto',
        padding: '10px 12px',
        borderRadius: 12,
        border: '1px solid var(--gold-border)',
        background: 'rgba(7,6,10,0.94)',
        fontFamily: 'var(--font-geist-mono, monospace)',
        fontSize: 11,
        lineHeight: 1.35,
        color: 'var(--text-secondary)',
        pointerEvents: 'none',
      }}
      aria-hidden
    >
      <strong style={{ color: 'var(--gold)', display: 'block', marginBottom: 6 }}>Feed debug</strong>
      <div>wasDiscarded: {String(snapshot.wasDiscarded)}</div>
      <div>nav: {snapshot.navigationType ?? '—'}</div>
      <div>list: {snapshot.feedListLength} · memory: {String(snapshot.ownMemoryCount)}</div>
      <div>loading: {String(snapshot.loading)} · ready: {String(snapshot.listReady)} · mix: {String(snapshot.lyricsMixReady)}</div>
      <div>snapshot posts: {snapshot.snapshotPostCount} · mounted: {String(snapshot.listMounted)}</div>
      <div>first touch: {snapshot.firstTouchAt ?? '—'}</div>
      <div style={{ marginTop: 6 }}>
        {snapshot.recentEvents.map((e) => (
          <div key={`${e.type}-${e.at}`}>{e.type} @ {new Date(e.at).toISOString().slice(11, 23)}</div>
        ))}
      </div>
    </div>
  )
}