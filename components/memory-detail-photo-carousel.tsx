'use client'

import { useCallback, useState } from 'react'
import Image from 'next/image'
import type { MemoryPublic } from '@/lib/memory/types'

export function MemoryDetailPhotoCarousel({ photos }: { photos: MemoryPublic['photos'] }) {
  const images = photos.filter((p) => p.mediaType === 'image')
  const [index, setIndex] = useState(0)
  const count = images.length
  const current = images[index]

  const go = useCallback(
    (dir: -1 | 1) => {
      if (count <= 1) return
      setIndex((i) => (i + dir + count) % count)
    },
    [count],
  )

  if (!current) {
    return <div className="margo-memory-detail-carousel margo-memory-detail-carousel--empty" aria-hidden />
  }

  return (
    <div className="margo-memory-detail-carousel">
      <CarouselPeek show={index > 0} />
      <div
        className="margo-memory-detail-carousel__frame"
        onTouchStart={(e) => {
          const x = e.touches[0]?.clientX
          ;(e.currentTarget as HTMLElement).dataset.touchX = x != null ? String(x) : ''
        }}
        onTouchEnd={(e) => {
          const start = Number.parseFloat((e.currentTarget as HTMLElement).dataset.touchX || '')
          const end = e.changedTouches[0]?.clientX
          if (!Number.isFinite(start) || end == null) return
          const delta = end - start
          if (Math.abs(delta) < 40) return
          go(delta < 0 ? 1 : -1)
        }}
      >
        {count > 1 ? (
          <span className="margo-memory-detail-carousel__counter">
            {index + 1}/{count}
          </span>
        ) : null}
        <Image
          src={current.url}
          alt=""
          fill
          sizes="(max-width: 639px) 100vw, 480px"
          className="margo-memory-detail-carousel__img"
          priority
          unoptimized
        />
      </div>
      <CarouselPeek show={index < count - 1} trailing />
      {count > 1 ? (
        <div className="margo-memory-detail-carousel__dots" role="tablist" aria-label="Pictures">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              className={`margo-memory-detail-carousel__dot${i === index ? ' margo-memory-detail-carousel__dot--active' : ''}`}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

function CarouselPeek({ show, trailing = false }: { show: boolean; trailing?: boolean }) {
  if (!show) return null
  return <span className={`margo-memory-detail-carousel__peek${trailing ? ' margo-memory-detail-carousel__peek--trail' : ''}`} aria-hidden />
}