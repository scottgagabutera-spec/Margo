function normalizeDepthPath(path: string): string {
  let p = path.split('?')[0]
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1)
  return p.toLowerCase()
}

/** True for /you or the signed-in user's /profile/{username} — not other people's profiles. */
export function isOwnProfileDepthPath(
  path: string,
  ownProfileHref: string | null | undefined,
): boolean {
  const p = normalizeDepthPath(path)
  if (p === '/you') return true
  const own = ownProfileHref ? normalizeDepthPath(ownProfileHref) : null
  return !!(own && p === own)
}