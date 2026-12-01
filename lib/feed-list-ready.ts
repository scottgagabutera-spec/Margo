/** Pure feed empty-state gate — used by Feed and unit tests for new accounts. */
export function feedListReady(seeded: boolean, postCount: number, loading: boolean): boolean {
  return seeded && (postCount > 0 || !loading)
}

/** You-tab keepalive mounts once identity finishes loading; YouTabPage handles missing username. */
export function canMountYouKeepalivePane(input: {
  signedIn: boolean
  identityLoading: boolean
  username: string | null | undefined
}): boolean {
  void input.username
  return input.signedIn && !input.identityLoading
}
