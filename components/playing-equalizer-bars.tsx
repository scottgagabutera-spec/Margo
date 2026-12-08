'use client'

/** Small animated bars for "now playing" on memory song controls. */
export function PlayingEqualizerBars({ size = 12, color = 'var(--gold)' }: { size?: number; color?: string }) {
  const w = Math.max(2, Math.round(size / 5))
  const h = size
  return (
    <span className="margo-playing-bars" style={{ height: h, gap: 2 }} aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="margo-playing-bars__bar"
          style={{
            width: w,
            background: color,
            animationDelay: `${i * 0.12}s`,
          }}
        />
      ))}
    </span>
  )
}