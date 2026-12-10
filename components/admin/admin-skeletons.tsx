'use client'

import type { CSSProperties } from 'react'
import { adminStyles as S } from '@/components/admin/admin-shared'

const shimmer: CSSProperties = {
  background: 'linear-gradient(90deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 100%)',
  backgroundSize: '200% 100%',
  animation: 'adminShimmer 1.2s ease-in-out infinite',
  borderRadius: 8,
}

function Block({ h, w = '100%', style }: { h: number; w?: string | number; style?: CSSProperties }) {
  return <div style={{ ...shimmer, height: h, width: w, marginBottom: 10, ...style }} />
}

export function AdminListPageSkeleton({ chips = 4, cards = 3 }: { chips?: number; cards?: number }) {
  return (
    <div>
      <Block h={28} w="45%" />
      <Block h={14} w="70%" />
      <Block h={40} style={{ marginTop: 16, marginBottom: 14 }} />
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {Array.from({ length: chips }).map((_, i) => (
          <Block key={i} h={32} w={72} style={{ marginBottom: 0 }} />
        ))}
      </div>
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} style={{ ...S.card, marginBottom: 10 }}>
          <Block h={18} w="55%" />
          <Block h={12} w="80%" />
          <Block h={12} w="40%" />
        </div>
      ))}
      <style>{`
        @keyframes adminShimmer {
          0% { background-position: 100% 0; }
          100% { background-position: -100% 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          div { animation: none !important; }
        }
      `}</style>
    </div>
  )
}

export function AdminHomeSkeleton() {
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
        <Block h={80} />
        <Block h={80} />
      </div>
      <Block h={12} w="30%" />
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} style={{ ...S.card, display: 'flex', gap: 12, alignItems: 'center' }}>
          <Block h={40} w={40} style={{ marginBottom: 0, flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <Block h={14} w="50%" />
            <Block h={12} w="70%" />
          </div>
        </div>
      ))}
    </div>
  )
}