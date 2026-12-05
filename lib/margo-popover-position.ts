/** Anchored action menu — right edge aligned to trigger, viewport aware. */

export function computeMargoPopoverPosition(input: {
  triggerRect: DOMRect
  menuWidth: number
  menuHeight: number
  viewportTop?: number
  viewportBottom?: number
  viewportWidth?: number
  viewportOffsetLeft?: number
  edgePad?: number
  gap?: number
}): { top: number; left: number; openUp: boolean } {
  const edgePad = input.edgePad ?? 12
  const gap = input.gap ?? 6
  const vTop = input.viewportTop ?? 0
  const vBottom = input.viewportBottom ?? (typeof window !== 'undefined' ? window.innerHeight : 800)
  const vWidth = input.viewportWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 390)
  const offsetLeft = input.viewportOffsetLeft ?? 0

  const spaceBelow = vBottom - input.triggerRect.bottom - edgePad
  const spaceAbove = input.triggerRect.top - vTop - edgePad
  const openUp =
    spaceBelow < input.menuHeight + gap && spaceAbove >= input.menuHeight + gap
  const top = openUp
    ? input.triggerRect.top - gap - input.menuHeight
    : input.triggerRect.bottom + gap
  const leftRaw = input.triggerRect.right - input.menuWidth
  const left = Math.min(
    Math.max(edgePad + offsetLeft, leftRaw + offsetLeft),
    Math.max(edgePad + offsetLeft, offsetLeft + vWidth - input.menuWidth - edgePad),
  )
  return { top, left, openUp }
}