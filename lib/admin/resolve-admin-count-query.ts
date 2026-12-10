/** Use zero when a single operator count query fails; caller logs with the route label. */
export function resolveAdminCountQuery(
  label: string,
  result: { count: number | null; error: { message: string } | null },
  log: (message: string, detail: string) => void = defaultLog,
): number {
  if (result.error) {
    log(`[admin/counts] ${label}`, result.error.message)
    return 0
  }
  return result.count ?? 0
}

function defaultLog(route: string, detail: string) {
  console.error(route, detail)
}