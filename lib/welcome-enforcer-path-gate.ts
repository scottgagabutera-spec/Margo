/** Tracks last pathname the welcome enforcer evaluated (SPA retries on navigation). */
export function welcomeEnforcerPathAllowsCheck(
  previousPath: string | null,
  nextPath: string,
): boolean {
  return previousPath !== nextPath
}