/** Visitor profile — show skeleton whenever there is nothing to render yet. */
export function shouldShowProfileVisitorSkeleton(
  profile: unknown,
  notFound: boolean,
): boolean {
  return !profile && !notFound
}