'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { LYRIC_FONT, UI_FONT } from '@/lib/fonts'
import {
  adaptiveTextColorOnBackground,
  adaptiveTextCssColor,
  adaptiveTitleCssOnPhotoScrim,
} from '@/lib/ui/adaptive-text-color'

const MIN_PX = 11
const MAX_PX = 15

export function MemoryTileTitle({
  text,
  variant,
  sampleBg,
  useLora = false,
  maxPx = MAX_PX,
  minPx = MIN_PX,
}: {
  text: string
  variant: 'scrim' | 'words'
  sampleBg: string
  useLora?: boolean
  maxPx?: number
  minPx?: number
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [fontSize, setFontSize] = useState(maxPx)
  const color =
    variant === 'scrim'
      ? adaptiveTitleCssOnPhotoScrim()
      : adaptiveTextCssColor(adaptiveTextColorOnBackground(sampleBg))

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const box = el.parentElement
    if (!box) return
    const maxH = box.clientHeight
    const maxW = box.clientWidth
    let size = maxPx
    for (; size >= minPx; size--) {
      el.style.fontSize = `${size}px`
      if (el.scrollHeight <= maxH && el.scrollWidth <= maxW) break
    }
    setFontSize(size)
  }, [text, maxPx, minPx])

  return (
    <span
      ref={ref}
      className="margo-memory-tile-title"
      style={{
        fontFamily: useLora ? LYRIC_FONT : UI_FONT,
        fontStyle: 'normal',
        fontWeight: useLora ? 400 : 500,
        fontSize,
        color,
        lineHeight: 1.2,
      }}
    >
      {text}
    </span>
  )
}
