import { FeedPostSkeletonList } from '@/components/margo-skeletons'

/** Body-only silhouette — real tab bar / header come from the primary shell. */
export default function FeedLoading() {
  return (
    <div className="margo-feed-lyrics-body-loading" style={{ paddingBottom: 40 }}>
      <FeedPostSkeletonList count={3} />
    </div>
  )
}