# Fairness, discovery, Shorts, and catalog — architecture notes

Read the repo before changing behavior (last aligned: December 2026, post–PR #439). Labels: **Today** = shipped; **Proposed** = intended build; **Needs Scott's approval** = product/policy not decided or not funded yet. **PUBLIC** = explain to users; **INTERNAL** = operators only.

**Founder decisions (locked):**
1. **Feed Shorts is opt-in per song** (`songs.shorts_enabled`). **Studio Promote** (queue, encode, YouTube/TikTok) is a **separate** path — promote approval does **not** gate feed Shorts and feed opt-out does **not** block promote.
2. Collect **optional country and languages at onboarding**; store on profile. **No** regional ranking, **no** 70/30 Discover/Shorts blend yet. **Never** infer a person’s music taste or artist identity from IP alone.
3. **Prepare** a **5–10% new-artist shelf allocation** in design/docs; **do not activate** in production until there are enough eligible artists and baseline exposure metrics.

---

## 1. Shorts at scale (10k → 100k songs)

**Today (INTERNAL):** Feed Shorts are env-gated (`NEXT_PUBLIC_MARGO_FEED_SHORTS_ENABLED`, default off). Shelf input: paginated vibed `lyric_lines` capped at **200 rows** (`lib/feed-shorts-lyric-fetch.ts`), songs via paged prefetch (`lib/primary-tab-prefetch.ts`), `buildLyricMomentsFromRows`, then `lib/shorts-shelf-rotation.ts` (one moment per song per UTC day, batch ≤20, round-robin by **`owner_profile_id`**, `computeMaxPerArtist`). Client cache ~60s. **Per-viewer repeat protection (device):** `localStorage` seen list (2s dwell, 7d TTL, capped) — **seen ordering applies only when appending the next batch** (`lib/feed-shorts-stable-playlist.ts`); the on-screen playlist order is frozen after load so scroll/swipe-back stay stable. Signed-in and signed-out share the same device list. Does **not** use PostHog. **Feed card Today:** 9:16 centered card (`lib/shorts-frame-layout.ts`), unified Shorts layout (`lib/shorts-unified-card-layout.ts`), no Margo mark, no progress line. **Eligibility Today:** `status=live`, audio URL, **`shorts_enabled=true` (opt-in; new uploads default off in Studio)**, vibed line, CDN-safe playback URL, `owner_profile_id` present (`hooks/useFeedShortsClips.ts`). **Rotation/eligibility must never depend on PostHog** — analytics are observe-only. **PUBLIC:** “Artists opt in per song for feed Shorts; separate from Promote.”

| Scale | Expected behavior | Stress point |
|-------|-------------------|--------------|
| ~10k songs / dozens–hundreds of artists | Shelf usually fills; daily dedupe per song works | **200-row cap** may omit tail songs if sort order is stale |
| ~100k songs | Same client pipeline; eligible set is **sampled**, not exhaustive | Tail artists/songs under-represented; repeat feel if sample skewed |
| Beyond 100k (later) | Needs server-side candidate API | Full client assembly not viable |

**Proposed — build now (before nightly jobs):**
1. **SQL + indexes audit** on the Shorts eligibility query path (`lyric_line_vibes` / `lyric_lines` join, `songs` filters: `status`, `shorts_enabled`, `owner_profile_id`). Goal: raise or replace the 200-row cap with **keyset pagination** or **server-side “eligible moments” query** if indexes make full eligibility cheap enough.
2. Document cap and sort order in runbooks (**INTERNAL**).

**Proposed — build only if query/index path insufficient:**
- Nightly **eligible moment snapshot** (metadata only: `song_id`, `line_id`, `owner_profile_id`, vibes) — **Needs Scott's approval** for ops cost.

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

**Today:** Songs — `sortSongsCatalog` (`lib/discover-view-more-logic.ts`): “trending” = `plays + resonates×3` (lifetime, not windowed); “top” = `lyricUses`; A–Z. Artists — display name sort. Moments — vibe filter + `lib/lyric-moments-board.ts`.

**Proposed (inactive until data):** Default song sort = windowed velocity (§5) + per-artist exposure caps; artist rows = tiered round-robin + engagement with caps. **Needs Scott's approval** to replace Today’s simple sort on Discover.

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

### Shorts and export presentation standard (**Today**)

**One path:** Feed Shorts, Studio Promote preview, and 9:16 MP4 export share `lib/shorts-unified-card-layout.ts` (via `resolveStageCardLayout` → `resolveSocialExportLayout` when `layoutVariant === 'shorts'`), rendered in React by `StageMomentCard` + `StageSocialCardLayers`. Semantic lyrics: `lib/lyric-presentation-standard.ts` + `lib/lyric-moment-presenter.ts` (abbreviation guard: `lib/lyric-abbreviation-splits.ts`). **Feed-only:** signed-out **Sign up** pill (`components/shorts-card-chrome.tsx`), no Margo mark, tap/mute chrome — no feed-specific lyric/plate typography.

**Card size (feed pager):** `width = min(availableWidth − 2×12px, availableHeight × 9/16)`; `height = width × 16/9`; card centered horizontally and vertically in the scroll slide (`lib/shorts-frame-layout.ts`). Signed-in and signed-out use the same size. Future action rail overlays inside the card’s right edge and takes no layout space (empty today).

**Frame:** All measures are fractions of card width **W** (`cqw` in CSS; layout resolver uses W/100 px).

**Fonts:** Lyrics **Lora**; title, artist, pill **Geist**.

**Sizing:** Primary size by primary-row character count only — ≤45 → **7.6** cqw, ≤90 → **6.6** cqw, longer → **6.0** cqw (three tiers, no shrink-to-fit loop). Line-height **1.28**; text centered; letter-spacing normal. Lyric block vertically centered on **42%** of card height; side padding **7** cqw each side; max **6** rows.

**Wrapping:** Rows that fit on one line never wrap; others balanced-wrap to at most **2** lines at content width `W − 14%`. Secondary rows (translation, romanization, parenthetical): **74%** of primary size, italic, muted, **0.25em** gap above. Gap between separate primary rows: **0.38em** (Promote `stanzaGapEm`).

**Footer plate:** Width **77%** of W, centered horizontally, vertically centered on **80%** of card height; cover, title, artist, radius/padding from `LYRIC_PRESENTATION_PLATE_*` / `LYRIC_PRESENTATION_META_*` in `lib/lyric-presentation-constants.ts`. Long titles ellipsize the same in feed and Promote. **No** playback progress line on the feed card.

**Sign up pill (signed-out feed only):** top-right **4** cqw inset from top and right; must not overlap lyric, plate, or mute; lyric/plate positions unchanged when hidden.

**Mute (feed):** **2.5** cqw inset from bottom-right (matches Promote preview **10px** at 400px card width). Card radius **4.5** cqw.

**Stories dock:** Fixed bottom-right; **12px** + `safe-area-inset-right` / `safe-area-inset-bottom` via `--margo-stories-dock-inset-*` in `app/globals.css` (no `max-width` clip on the dock). On Feed Shorts, dock sits above the tab bar + Shorts chrome; move dock up if it would cover pill/mute, never the card.

**Tests:** `lib/shorts-card-parity.test.ts` (feed vs Promote resolver parity, tiers, card size, 42%/80%, abbreviations), `lib/shorts-frame-layout.test.ts`, `lib/lyric-presentation-standard.test.ts`, `lib/lyric-moment-presenter.test.ts`.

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
- **200-row** moment prefetch cap; no keyset/server candidate API; `shorts_enabled` not in SQL filter yet.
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