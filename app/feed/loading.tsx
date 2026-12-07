import { FeedPostSkeletonList } from '@/components/margo-skeletons'

/** Body-only silhouette — real tab bar / header come from the primary shell. */
export default function FeedLoading() {
  return (
    <div className="margo-feed-lyrics-body-loading" style={{ padding: '12px 16px 40px' }}>
      <FeedPostSkeletonList count={3} />
    </div>
  )
}
