# Fairness, discovery, Shorts, and catalog — architecture notes

Read the repo before changing behavior (last aligned: December 2026, discovery visibility PR). Labels: **Today** = shipped; **Proposed** = intended build; **Needs Scott's approval** = product/policy not decided or not funded yet. **PUBLIC** = explain to users; **INTERNAL** = operators only.

### ELIGIBILITY · OPPORTUNITY · EXPOSURE · PERFORMANCE (**INTERNAL**)

| Term | Meaning |
|------|---------|
| **ELIGIBILITY** | A song/artist/moment may enter discovery (live, active artist, vibed line, audio, Shorts opt-in when applicable). |
| **OPPORTUNITY** | An eligible item is included in the daily candidate pool or shelf rotation for a chance to be shown — **not** the same as being seen. A pool row is an opportunity. |
| **EXPOSURE** | A genuine impression (visible, dwell-qualified) — measured later in Postgres; not used for fairness rotation today. |
| **PERFORMANCE** | Audience response (plays, resonates, saves) used only with exposure-adjusted caps in future ranking — not in the visibility PR. |

**Today — song-level pool:** `list_eligible_song_moments` (migration `20261206120000_list_eligible_song_moments.sql`, **Scott applies**) returns **1–3 unique** `candidate_line_indices` per song (one row per **distinct** vibed line; multi-vibe lines are not overweighted). **RPC path:** that array order is authoritative. App runs `buildLyricMomentsFromRows` and keeps the **first buildable** candidate. **`pickDailyMomentForSong`** is used only on the **bounded keyset fallback** when the RPC is missing — same hash input, deterministic, but may pick a different line than SQL (harmless). **Privacy:** signed-out discovery excludes owners with `profiles.is_private = true` because the function joins profiles as **SECURITY INVOKER** (intentional). Constants: **`POOL_MAX_SONGS = 1_000`**, **`DISCOVER_HOME_CANDIDATE_SONGS = 50`**. Keyset — no OFFSET. RPC fallback **only** when the function is missing. Discover home **Songs**: newest **12**. **Studio:** Shorts ON default. **Go-live:** `invalidatePrimaryTabDiscoveryCaches()`.

**Proposed — R2 daily discovery pool (next step, not this PR):** A server route writes a small **JSON** snapshot per UTC day to **R2/CDN** (`song_id`, `owner_profile_id`, `candidate_line_indices`, no media) on go-live and once per UTC day; clients read it for **anon** discovery at **zero Supabase egress**, with Postgres RPC as fallback. Invalidate on go-live, hide, freeze, or artist removal. Needs: route + key naming, cron/trigger policy, version stamp, and cache-bust wired to `invalidatePrimaryTabDiscoveryCaches`.

**Founder decisions (locked):**
1. **Feed Shorts is opt-in per song** (`songs.shorts_enabled`). **Studio Promote** (queue, encode, YouTube/TikTok) is a **separate** path — promote approval does **not** gate feed Shorts and feed opt-out does **not** block promote.
2. Collect **optional country and languages at onboarding**; store on profile. **No** regional ranking, **no** 70/30 Discover/Shorts blend yet. **Never** infer a person’s music taste or artist identity from IP alone.
3. **Prepare** a **5–10% new-artist shelf allocation** in design/docs; **do not activate** in production until there are enough eligible artists and baseline exposure metrics.

---

## 1. Shorts at scale (10k → 100k songs)

**Today (INTERNAL):** Feed Shorts are env-gated (`NEXT_PUBLIC_MARGO_FEED_SHORTS_ENABLED`, default off). Shelf input: **full eligible song-level pool** via `list_eligible_song_moments` + neighbor line hydrate (`lib/eligible-song-moments-pool.ts`, `lib/primary-tab-prefetch.ts`), then existing `buildDailyClipsPerSong` → `rotateShortsBatch` (batch ≤20, round-robin by **`owner_profile_id`**, `computeMaxPerArtist`). Client cache ~60s unless invalidated on go-live. **Per-viewer repeat protection (device):** `localStorage` seen list (2s dwell, 7d TTL) — stable playlist unchanged (`lib/feed-shorts-stable-playlist.ts`). Does **not** use PostHog for rotation. **Eligibility:** `status=live`, audio, **`shorts_enabled` not false**, vibed line, active `owner_profile_id`, CDN-safe URL (`hooks/useFeedShortsClips.ts`). **New uploads default Shorts ON**; artists may opt out per song.

| Scale | Expected behavior | Stress point |
|-------|-------------------|--------------|
| ~10k songs | Keyset RPC pages (`POOL_PAGE_SIZE` 50) until `POOL_MAX_SONGS` | Hydrate query per page |
| ~100k songs | Above 1k eligible → tail songs excluded until R2 pool | Egress + latency |
| Beyond 100k (later) | R2 daily JSON pool + optional nightly Postgres snapshot | **Needs Scott's approval** |

**Proposed — later (not approved for product yet):** Stratified pools (new / rising / evergreen), regional strata, edge KV seen-history.

---

## 2. Fairness

**Definition (PUBLIC):** **Comparable opportunity**, not equal results. Over a rolling window, eligible artists should receive a **fair share of chances** to appear in Shorts; outcomes (plays, resonates) will differ by quality and user choice.

**Artist identity (INTERNAL — required for fairness math):** Use **`owner_profile_id`** on the **song** row — in Margo today this is the **uploading artist’s profile id** (same id used for Studio ownership and `profiles`). Display name is UI-only. Manager/label accounts mapping multiple human artists to one roster are **Proposed / later — Needs Scott's approval**, not in code now.

**Measure (INTERNAL):** Per `owner_profile_id`: eligible moments, shelf opportunities (days in rotation), Shorts impressions/plays/completes (PostHog once wired). Opportunity index = impressions ÷ opportunities; weekly Gini across artists for **alerts**, not auto-throttle.

**Today:** Per-batch cap (~2 clips per artist when many artists), one song per artist per round, one moment per song per day.

**Proposed — repeat protection:** Per-viewer **seen** set (localStorage → optional account KV): deprioritize repeats within N clips / 7d. **Must not override** explicit user signals: vibe filter, follows, opened song link, “play again” (**PUBLIC:** “We try not to show the same Short back-to-back; your follows and filters still win.”).

**Proposed — new-artist allocation (prepared, inactive):** Reserve **5–10%** of shelf slots for artists whose **first live song** is within 30d. **Unused reserved slots return to normal rotation** — never leave an empty shelf. **Needs Scott's approval to activate** when: (a) ≥ **30** eligible independent artists with opt-in Shorts songs, and (b) ≥ **4 weeks** baseline exposure data.

**Proposed — resonate boost (inactive):** Capped +1 weight tier, max one extra slot/day/artist — **Needs Scott's approval** after abuse review.

**50% session share (INTERNAL alert only):** If one `owner_profile_id` accounts for **>50%** of Shorts impressions in a session **and** ≥ **K** other eligible independent artists exist (suggest **K ≥ 8**), log alert — **not** a user-facing promise and **not** hard-stop while catalog is thin.

---

## 3. Region and language

**Today:** No region-aware Shorts or Discover ranking. Welcome onboarding collects role/creator type, not country/languages (`app/welcome/page.tsx`).

**Proposed — build (founder-approved):** Optional **country** and **languages** on onboarding + profile edit; persisted on `profiles`. **PUBLIC:** “Optional — helps us show relevant copy and, later, discovery options. We don’t use your IP to decide what music you like.”

**Prohibited (founder-approved):** IP-derived country for **ranking** Shorts, songs, or artists; **70/30** or any regional blend — **Needs Scott's approval** before any regional discovery product.

**INTERNAL (allowed later, non-ranking):** Coarse IP for **compliance** (geo-blocked content), **CDN**, fraud — never mixed into taste models without explicit consent fields.

---

## 4. Discover artists / songs ordering

**Security rule:** `SECURITY INVOKER` functions run as the caller; every SQL helper they call needs `EXECUTE` for that caller (`anon` / `authenticated`). Verify each public RPC under `SET LOCAL ROLE` as both roles — never only as the table owner.

**Today — Discover Resonance (home row + `/discover/resonance`):** `list_discover_resonance_posts` — all-time resonate ranking with keyset paging; posts with a linked profile require `is_private = false` and active account; legacy posts with no `author_profile_id` remain public (same as feed + old Resonance row); feed-equivalent post eligibility; sorts Default (14-day post window + rank) / Top / Newest; client interleave on Default display only (authorless posts interleave by post id); counts are live (mid-scroll skip/repeat possible). Not fed by PostHog.

**Today:** Songs — `sortSongsCatalog` (`lib/discover-view-more-logic.ts`): “trending” = `plays + resonates×3` (lifetime, not windowed); “top” = `lyricUses`; A–Z. **Discover see-more default (Trending segment only):** after trending sort, `applyNewSongWindowOrder` (`lib/discovery/new-song-window.ts`, **`NEW_SONG_WINDOW_DAYS = 14`**) lifts eligible songs whose `createdAt` is within the last 14 days to the top (newest first), then keeps the rest in trending order; deterministic **`interleaveAdjacentOwners`** avoids back-to-back songs from the same artist when a swap exists. Top / A–Z segments are unchanged. **Discover home Songs row** stays newest-first (unchanged). **Moments** (home row + see-all): one moment per song per UTC day (`pickDailyMomentForSong`), then the same new-window + interleave helper — no free shuffle. Vibe chips still filter subsets; default ordering runs on the filtered list. **This is new-song discovery, not new-artist share** — the prepared **5–10% new-artist allocation remains OFF** (§2).

**Today — Shorts end-of-shelf:** When every clip key from the daily pool is already on the playlist, `buildNextShortsPlaylistBatch` (`lib/feed-shorts-stable-playlist.ts`) enters a **recycle pass** that does **not** call `rotateShortsBatch`. A deterministic **cursor** walks a **full pass order** of the daily pool (one clip per song per pass): device-seen clips last (`deprioritizeSeenShortsClips`), fresh vs seen segments each round-robin by `owner_profile_id` without the per-batch artist cap. Appends take the next slice up to `SHORTS_BATCH_SIZE`; the cursor resets when the UTC day or pool signature changes. On-screen clips are never reordered; repeats append at the end with `allowRepeatKeys`. Initial shelf batch and unseen-key appends still use `rotateShortsBatch` unchanged.

**Today — Discover artists (home row + `/artists`):** `list_discover_artists` (migration `20261207120000_list_discover_artists.sql`) — **SECURITY INVOKER**, explicit **`is_private = false`** (private artists never appear in directory, including for followers and the owner), plus `is_artist`, not admin, not deactivated, `artist_status` in `active`/`warned`, and excluded usernames from `lib/discover-artist-roster.ts`. **Keyset only** — no OFFSET. First page fixes **`utc_day`** and **`as_of`**; later pages pass them back so midnight and 14-day boundary changes do not reorder mid-scroll (snapshot-stable cursor). **Sorts:** `default` = 14-day `artist_verified_at` window (ordering only, same constant as songs) then `margo_stable_hash32(id:utc_day)`; `az`; `newest`. Live song counts are computed server-side (`status = live`, `deleted_at is null`). Keyset pagination is not a frozen DB snapshot: rename/add/remove mid-scroll can cause an acceptable skip/repeat in A–Z. **New-artist 5–10% share remains OFF.**

**Proposed (inactive until data):** Default song sort = windowed velocity (§5) + per-artist exposure caps; artist rows = tiered round-robin + engagement with caps. **Needs Scott's approval** to replace Today’s lifetime trending formula on Discover.

---

## 5. “New” and “Trending”

**Today — feed post badges (PUBLIC):** **New** = age &lt; **24h** and no Trending/Top (`lib/feed-rank.ts`). **Trending/Top** use lifetime costly-engage mix and kind floors — **not** catalog velocity.

**Today — catalog Discover:** No “Trending” badge; sort is static formula above.

**Proposed — catalog scoring (INTERNAL math, badges OFF until data):**

Window `W = 7d`, song `s`:

```
velocity(s) = (plays_W + 3·resonates_W) / (1 + days_since_live)^0.8
score(s)    = velocity(s) · ln(1 + unique_listeners_W)
```

If `unique_listeners_W < 5`: `score *= unique_listeners_W / 5` (smoothing).

**Worked example:** 42 plays, 6 resonates, 12 listeners, 3 days since live → `(42+18) / (4^0.8) ≈ 19.8`, `score ≈ 19.8 × ln(13) ≈` **50.8** (not 35).

**Badge policy (Needs Scott's approval to enable):**
- **No percentile/P90 badges** until ≥ **N** live songs with ≥ **7d** of play stats (suggest **N ≥ 50**).
- Until then: only **minimum floors** (e.g. hide “Trending” unless `unique_listeners_W ≥ 10` and `plays_W + resonates_W ≥ threshold`).
- **New song/artist** labels use explicit time windows (e.g. first live &lt; 14d) — not percentile rank.

**Needs Scott's approval:** Whether post Trending and catalog Trending stay separate forever.

---

## 6. Moments

**User-picked (PUBLIC, flexible Today):** Compose / line picker — any full line or adjacent paragraph; non-empty text; **no** minimum word count in picker (`components/compose-line-picker.tsx`, `app/compose/page.tsx`).

**System-built (INTERNAL, validated Today):** Feed/Shorts/Discover board — ≥4 words (`MIN_MOMENT_WORDS` in `lib/lyric-moments-board.ts`), vibe-tagged lines, ±1 line window (`lib/catalog-lyric-unit.ts`); optional curated moments stricter (`lib/moments/validate-curated-moments.logic.ts`); Promote generation uses separate OpenAI windows (`lib/promote/generate-catalog-moments.ts`).

**Proposed (founder-aligned):** Keep **dual standard** — flexible user moments vs validated system moments; document in one spec. **Substring inside a line (Proposed):** Requires word-level timestamps — **Needs Scott's approval** (schema + UI).

### Shorts and Promote card (**Today**)

**Single source of truth:** `lib/promote-shorts-card.ts` → `resolvePromoteShortsCardLayout` → `resolveSocialExportLayout` (`layoutVariant === 'shorts'`) with `STAGE_SHORTS_LAYOUT_REF` in `lib/moment-export/layout/constants.ts`. Feed Shorts, Studio Promote preview, and 9:16 MP4 export use this resolver only. React: `StageMomentCard` + `StageSocialCardLayers`; preview lyrics use `PROMOTE_SHORTS_LYRIC_PREVIEW_SCALE` (**1.22**). **M logo** on feed Shorts (same as Promote). **Feed-only:** signed-out **Sign up** pill top-left (`components/shorts-card-chrome.tsx`); no progress line.

**Card size (feed pager):** `width = min(availableWidth − 2×12px, availableHeight × 9/16)`; `height = width × 16/9`; card centered horizontally and vertically in the scroll slide (`lib/shorts-frame-layout.ts`). Signed-in and signed-out use the same size. Future action rail overlays inside the card’s right edge and takes no layout space (empty today).

**Lyrics:** `presentLyricTextFillRegion` in the Shorts safe band; line-height **1.28**; stanza gap **0.38em**; fill-region shrink between ref max/min (main Promote).

**Sign up pill:** top-left **4cqw** (mirrors M mark top inset). **Mute:** **2.5cqw** bottom-right in feed chrome. **Stories dock:** portaled to `body`; `--margo-stories-dock-inset-x` = `max(12px, safe-area-inset-right)`.

### Feed navigation and loading (**Today**)

- Fresh **Feed** tab → **Lyrics** (`margo:primary-tab-reselect` in `app/feed/page.tsx`).
- Sub-tab taps paint immediately (`paintFeedSubTab`); URL follows in one `router.push`.
- **Back** restores sub-tab only via `shouldRestoreFeedSubTabSnapshot` (popstate / return pending) — not cold open.
- `?tab=shorts` opens Shorts. Loading: `FeedSubtabSkeleton` (no “Loading clips” text).

**Tests:** `lib/shorts-card-parity.test.ts`, `lib/feed-navigation.test.ts`, `lib/shorts-frame-layout.test.ts`.

**Studio copy hint (Today):** `components/studio/song-upload-form.tsx` — non-blocking tip when a lyric row is **>60** chars or has **≥2** sentence endings: “one short line per row looks best in Shorts.”

---

## 7. Upload to catalog and eligibility

**Today (PUBLIC pipeline):** Studio → R2 audio/artwork → `songs.status=processing` → Whisper → tag-vibes → `lyric_lines` + vibes → `status=live`. Discover/song page when live. Feed Shorts only if **`shorts_enabled`** (default true in form today — artists may turn off) + eligible moment + env flag.

**Eligibility matrix (INTERNAL):**

| State | Discover / song page | Feed Shorts shelf | Promote |
|-------|----------------------|-------------------|---------|
| `processing` | No (not live) | No | No |
| `live`, valid audio + lyrics + vibes | Yes | Only if `shorts_enabled` + vibed line + R2/CDN audio | Yes (separate queue) |
| `live`, `shorts_enabled=false` | Yes | **No** (opt-out) | Yes |
| Missing audio / blocked URL | Hidden or broken playback | Filtered (`useFeedShortsClips`) | Blocked at encode/publish |
| Deleted / non-live | No | No | No |
| Under review (if added later) | **Needs Scott's approval** for policy | No until approved | **Needs Scott's approval** |

**Needs Scott's approval:** Human moderation gate before `live` vs today’s auto-live after pipeline.

---

## 8. Privacy (three buckets)

**1. Anonymous / pre-account (Today):** `localStorage` feed return (`lib/margo-feed-return.ts`), resonate set, Shorts mute pref; up to 5 anon Shorts plays; PostHog/Vercel events if keys set (no email in Shorts props).

**2. Account-linked (Today):** Supabase auth → `profiles`, resonates, follows, plays in Postgres; analytics may attach `distinct_id` after login.

**3. Reset / delete (Today + Proposed copy):** **Reset (Proposed PUBLIC doc):** clear local feed return, resonate cache, Shorts seen prefs. **Delete:** `DELETE /api/delete-account` — server removal per API; **Needs Scott's approval** for analytics retention SLA and PostHog person deletion playbook.

**Proposed:** Do not merge anonymous PostHog person with account without login event; aggregate anonymous counts only.

---

## 9. PUBLIC vs INTERNAL summary

| Topic | PUBLIC | INTERNAL |
|-------|--------|----------|
| Feed Shorts | Opt-in per song; separate from Promote | Env flag (default off), 200-row cap, hash rotation, shared lyric presenter |
| Fairness | Comparable opportunity; filters/follows win | `owner_profile_id` caps, Gini alerts, 50% alert |
| New artists | (When active) “Extra room for new voices” | 5–10% slot flag, activation thresholds |
| Region | Optional country/languages you choose | No IP taste; no blend until approved |
| Trending | (When enabled) “More listens lately” | Window formula, floors, badge gates |
| Moments | You pick lines freely; we validate highlights | OpenAI, promote dedup |

---

## 10. Implementation gaps vs approval gaps

**Real implementation gaps (code/data today):**
- **EXPOSURE** ledger and PERFORMANCE-based catalog sort still **Proposed** (not this PR).
- Apply migration `20261206120000_list_eligible_song_moments.sql` in Supabase when ready (Scott).
- DB default for `shorts_enabled` may still be `true` for rows inserted outside Studio (migration **Proposed**).
- **No** onboarding country/languages fields.
- **No** new-artist slot code (intentionally inactive).
- Shorts analytics partially shipped (#439); resonate/share/follow-from-Shorts UI still missing.
- Catalog **trending** is lifetime sort, not windowed score; badges lack data gates.

**Not gaps — awaiting approval / data (do not ship until decided):**
- Regional Discover/Shorts ranking or 70/30 blend.
- Activating new-artist 5–10% allocation.
- P90/percentile Trending badges on catalog.
- Nightly eligible-moment index (only if SQL path fails audit).
- Resonate boost in shelf ranking.
- Substring moment picker (schema).

---

## 11. Artist, account, and content identity

| Concept | **Today** | Notes |
|---------|-----------|--------|
| **User account** | Supabase Auth user → `profiles` row | Signs in, resonates, follows, posts lyrics. |
| **Artist profile** | `profiles` with artist/studio access | Public `username`, display name, avatar; **`owner_profile_id` on songs points here**. |
| **Uploader** | Artist (or team member) using Studio | Creates `songs` row with `owner_profile_id =` their profile id. |
| **Song** | `songs` catalog row | Audio, artwork, lyrics, `shorts_enabled` (feed opt-in), `status`. |
| **System moment** | Vibed lyric line window | Built in `lib/lyric-moments-board.ts`; may become one Short candidate. |
| **Feed Short** | In-app shelf clip | `LyricMoment` + playback; not Promote MP4. |
| **Manager / label** | **Proposed / later** | **Needs Scott's approval** — no multi-artist roster identity in v1. |

---

## 12. SQL audit — Shorts eligibility path (read-only, Dec 2026)

**Client query:** `lyric_lines` with PostgREST `lyric_line_vibes!inner` and `songs!inner` (`lib/primary-tab-prefetch.ts`), `.range(offset, limit-1)` — **no `shorts_enabled` filter in SQL** (filtered client-side). Pages of 20, max **200** rows for Shorts.

**Indexes present:** `lyric_lines_song_id_line_index_key`, `lyric_lines_song_idx`, `lyric_line_vibes_pkey` (on `line_id`), `lyric_line_vibes_vibe_idx`, `songs_pkey`, `songs_status_order_idx`, `songs_owner_idx`.

**EXPLAIN (live + vibed join, LIMIT 20 OFFSET 0):** Nested loop / merge on `lyric_lines` index scan + `songs` pk filter `status=live` + index-only vibe lookup — low cost at current catalog size (~758 vibed-line rows estimated in plan).

**Can 200-row cap be lifted safely with keyset pagination?** **Proposed:** Yes **at 10k–100k scale** if the API orders by `(song_id, line_index)` (stable) and uses **keyset** `(last_song_id, last_line_index)` instead of OFFSET; add SQL filter `shorts_enabled = true` and `status = live` to shrink pages. OFFSET 180+ is OK at small N but degrades at large N — avoid OFFSET for production shelf. **Nightly index** only if filtered keyset scan still misses latency targets — **Needs Scott's approval**.