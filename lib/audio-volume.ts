/** HTMLMediaElement.volume must be a finite number in [0, 1]. */
export function clampHtmlMediaVolume(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(1, value))
}