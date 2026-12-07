/** Global single-open coordinator for Design A inline item action menus (no React). */

type Listener = () => void

let openKey: string | null = null
let openScrollTop = 0
const listeners = new Set<Listener>()

export const ITEM_ACTION_SCROLL_CLOSE_PX = 40

export function subscribeItemActionMenu(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getItemActionMenuOpenKey(): string | null {
  return openKey
}

export function getItemActionMenuOpenScrollTop(): number {
  return openScrollTop
}

export function setItemActionMenuOpen(key: string | null, scrollTop = 0): void {
  if (openKey === key) return
  openKey = key
  openScrollTop = scrollTop
  listeners.forEach((l) => l())
}

export function closeItemActionMenu(): void {
  setItemActionMenuOpen(null)
}