/** Null means the query failed; caller logs with the route label. */
export function resolveAdminCountQuery(
  label: string,
  result: { count: number | null; error: { message: string } | null },
  log: (message: string, detail: string) => void = defaultLog,
): number | null {
  if (result.error) {
    log(`[admin/counts] ${label}`, result.error.message)
    return null
  }
  return result.count ?? 0
}

function defaultLog(route: string, detail: string) {
  console.error(route, detail)
}