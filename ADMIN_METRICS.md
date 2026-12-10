# Admin operator metrics

Single source: `GET /api/admin/counts` (`lib/admin-operator-counts.ts`). Response includes `{ scope: "operator_snapshot", as_of: ISO8601 }`.

Cache: `Cache-Control: private, max-age=30` plus client cache (~30s). Call `invalidateCounts()` after any admin mutation so tiles refresh.

| Field | Definition | Query | Color | Opens |
| --- | --- | --- | --- | --- |
| `pending_post_reports` | Post reports awaiting review | `post_reports` where `status = 'pending'`, exact count | Red when shown | `/admin/reports?filter=pending` (combined list) |
| `pending_profile_reports` | Profile reports awaiting review | `profile_reports` where `status = 'open'`, exact count | Red when shown | Same as above |
| `pending_reports_total` | Sum of post pending + profile open | Derived | Red when > 0 | `/admin/reports?filter=pending` |
| `pending_artist_applications` | Artist applications awaiting decision | `artist_applications` where `status = 'pending'` | Red when > 0 | `/admin/artists?filter=pending` |
| `posts_top_level_total` | All feed posts without a parent | Scan top-level `posts.status` (bounded pages) | Neutral | `/admin/posts?filter=all` |
| `posts_top_level_by_status` | Count per raw `posts.status` for top-level posts | Same scan, grouped by status key | Neutral chips | `/admin/posts?filter=<raw status>` |
| `posts_flagged_top_level` | Top-level posts with flags | `posts` top-level, `flag_count > 0` | Red when > 0 | `/admin/posts?filter=flagged` |
| `songs_live` | Published catalog songs | `songs` where `status = 'live'` | Green caption | `/admin/catalog` |
| `artists_approved` | Licensed artists | `profiles` where `is_artist = true` | Green / neutral | `/admin/artists?filter=approved` |
| `artists_needing_attention` | Artists under moderation | `profiles` artists with `artist_status` in warned, frozen, removed | Red when > 0 | `/admin/artists?section=moderation` |
| `founding_enrolled` | All founding program rows | `founding_creators` row count | Neutral caption | `/admin/founding` |
| `founding_active` | Active or sealed founders | `founding_creators` where `status` in active, sealed | Neutral | `/admin/founding` (filter Active) |
| `signups_total` | Registered profiles | `profiles` row count | Gold label on growth card only | Growth expand on `/admin/overview` (chart is last 30 days) |

## UI color rules

- **Neutral**: ordinary totals and captions.
- **Gold**: selected navigation chips/tabs and primary confirm actions only.
- **Red**: pending reports, pending applications, flagged posts, artists needing attention.
- **Green**: live, approved, or successful completion states.
- Hide attention badges at zero.

## Reports number change

Previously some UI used only `post_reports` with `status = 'pending'`. Operator Reports now matches the Reports list: **pending post reports plus open profile reports**. Totals may increase when open profile reports exist.