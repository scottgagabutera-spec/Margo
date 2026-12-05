/** Anchored action menu — viewport aware (below trigger or beside studio ⋯). */

export type MargoPopoverPlacement = 'below' | 'beside'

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
  placement?: MargoPopoverPlacement
  /** Beside placement: do not extend past this x (e.g. 2-col studio grid midpoint). */
  besideColumnBoundaryX?: number
  /** Below placement: align menu start to trigger left instead of right-align. */
  anchorStart?: boolean
}): { top: number; left: number; openUp: boolean } {
  const edgePad = input.edgePad ?? 12
  const gap = input.gap ?? 6
  const vTop = input.viewportTop ?? 0
  const vBottom = input.viewportBottom ?? (typeof window !== 'undefined' ? window.innerHeight : 800)
  const vWidth = input.viewportWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 390)
  const offsetLeft = input.viewportOffsetLeft ?? 0
  const placement = input.placement ?? 'below'

  if (placement === 'beside') {
    let left = input.triggerRect.right + gap
    const colBound = input.besideColumnBoundaryX
    if (
      colBound != null
      && left + input.menuWidth > colBound - edgePad
      && input.triggerRect.left < colBound
    ) {
      left = input.triggerRect.left - gap - input.menuWidth
    } else if (left + input.menuWidth > offsetLeft + vWidth - edgePad) {
      left = input.triggerRect.left - gap - input.menuWidth
    }
    if (left < edgePad + offsetLeft) {
      left = edgePad + offsetLeft
    }
    let top = input.triggerRect.top
    let openUp = false
    if (top + input.menuHeight > input.triggerRect.bottom + 8) {
      top = input.triggerRect.top - input.menuHeight
      openUp = true
    }
    if (top + input.menuHeight > vBottom - edgePad) {
      top = Math.max(vTop + edgePad, vBottom - edgePad - input.menuHeight)
    }
    if (top < vTop + edgePad) {
      top = vTop + edgePad
    }
    return { top, left, openUp }
  }

  const spaceBelow = vBottom - input.triggerRect.bottom - edgePad
  const spaceAbove = input.triggerRect.top - vTop - edgePad
  const openUp =
    spaceBelow < input.menuHeight + gap && spaceAbove >= input.menuHeight + gap
  const top = openUp
    ? input.triggerRect.top - gap - input.menuHeight
    : input.triggerRect.bottom + gap
  let left = input.anchorStart
    ? input.triggerRect.left
    : input.triggerRect.right - input.menuWidth
  left += offsetLeft
  if (left + input.menuWidth > offsetLeft + vWidth - edgePad) {
    left = offsetLeft + vWidth - input.menuWidth - edgePad
  }
  if (left < edgePad + offsetLeft) {
    left = edgePad + offsetLeft
  }
  return { top, left, openUp }
}