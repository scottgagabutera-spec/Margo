/** Discover home + See all routes that share mobile compact chrome (not Feed). */

export function isDiscoverMobileLayoutPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  const p = pathname.split('?')[0]
  return p === '/discover' || p.startsWith('/discover/') || p === '/artists'
}