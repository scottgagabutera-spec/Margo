# Fairness, discovery, Shorts, and catalog — architecture notes

Read the repo (December 2026) before changing behavior. Each item is labeled **Today**, **Proposed**, or **Needs Scott's approval**. **PUBLIC** = safe to explain to users; **INTERNAL** = operator-only.

---

## 1. Shorts at scale

**Today (INTERNAL):** Feed Shorts build from capped lyric prefetch (`lib/feed-shorts-lyric-fetch.ts`, max 200 rows), `buildLyricMomentsFromRows`, then `lib/shorts-shelf-rotation.ts` (one moment per song per UTC day, batch ≤20, round-robin artists, `computeMaxPerArtist`). Client caches in `lib/primary-tab-prefetch.ts` (~60s). No per-viewer seen-history. **PUBLIC:** “Up to 20 clips, fairly rotated across artists.”

| Scale | Behavior | Breaks |
|-------|----------|--------|
| ~1k songs / tens of artists | Shelf fills; daily dedupe feels varied | 200-row cap may miss tail songs |
| ~100k songs | Same code scans eligible subset in prefetch window only | Unfair tail: songs never in first 200 lines; repeat feel if catalog skewed |
| ~10M songs / 5M artists | Postgres + client assembly not viable as today | Full scans, unbounded memory, rotation starves cold catalog |

**Proposed — build now:** Keep env-gated Shorts; document 200-row cap; add server-side **eligible moment index** (materialized view or nightly job) returning `(song_id, line_id, artist_id, vibes)` only. **Proposed — build later:** Stratified **candidate pools** (new / rising / evergreen), **per-artist caps**, **seen-history** in PostHog or edge KV (7d), regional pools. **Needs Scott's approval:** Budget for index job + CDN cardinality.

---

## 2. Fairness

**Definition (PUBLIC):** Every eligible artist should get **comparable opportunity** for Shorts impressions over a rolling window; no single artist or song should capture an outsized share without user choice.

**Measure (INTERNAL):** Track per artist: catalog **eligible moments**, **shelf opportunities** (days in rotation), **impressions**, **plays**, **completes**; index = impressions/opportunities (Gini on artists weekly).

**Today:** `shorts-shelf-rotation.ts` caps per-artist in a 20-clip batch; daily one-per-song. **Proposed:** Repeat protection (no same song within N clips for a viewer); **5–10%** reserved slots for artists with &lt;30d first live song; **Resonate boost** capped (+1 shelf weight tier, max 1 extra slot/day/artist). **Never (PUBLIC promise):** One artist &gt;50% of a session without explicit user follows/filter.

---

## 3. Region

**Today:** No region-aware Discover/Shorts in code. **Proposed (privacy-light):** `x-vercel-ip-country` on server routes (PUBLIC: coarse country only); optional onboarding **region + languages** on `profiles`; no GPS. **Discover/Shorts:** Blend **70% region pool + 30% global**; user toggle “Show global”; artists opt-in primary regions. **Anti-trap:** Always inject global stratum; respect language preferences, not only IP.

**Needs Scott's approval:** Which countries launch first; legal copy for IP-derived country.

---

## 4. Discover artists / songs ordering

**Today:** Songs — `sortSongsCatalog` in `lib/discover-view-more-logic.ts`: trending = `plays + resonates×3`; top = `lyricUses`; A–Z default tie-break. Artists — display name sort only. Moments — vibe filter + board rules (`lib/lyric-moments-board.ts`).

**Proposed (PUBLIC):** Songs default **balanced score** = trending velocity (below) with fairness caps; artists = round-robin within tier + resonate/ plays with **per-artist cap**; “New artists” row uses live window (§5). **Needs Scott's approval:** Replace simple trending sort on Discover songs tab.

---

## 5. “New” and “Trending”

**Today — New (feed badges):** `lib/feed-rank.ts` — **New** if post age &lt; **24h** and no Trending/Top badge (**PUBLIC**). **Today — Trending (posts):** Not time-window velocity; `trendingScore = engage / (ageHours + 2)^1.4` with costly engage mix (resonates×4 + echoes×5 + replays×6); badges need kind thresholds (`MIN_KIND_RESONATES` 8, etc.).

**Proposed — catalog Trending (INTERNAL formula, PUBLIC badge label):** For song `s` in region `r`, window `W=7d`:

```
velocity(s,r) = (plays_W + 3·resonates_W) / (1 + days_since_live)^0.8
score(s,r) = velocity · log(1 + unique_listeners_W)
```

Smoothing: if `unique_listeners_W < 5`, multiply by `listeners/5`. Badge if `score` ≥ **P90** regional pool and `unique_listeners_W ≥ 10`. **Example:** 42 plays, 6 resonates, 12 listeners, 3 days live → velocity ≈ (42+18)/(1+3)^0.8 ≈ 13.4; score ≈ 13.4×ln(13) ≈ **35** (illustrative; tune P90 on data).

**Needs Scott's approval:** Align post Trending with catalog Trending or keep separate systems.

---

## 6. Moments

**Today:** System moments — ≥4 words (`MIN_MOMENT_WORDS`), vibe-tagged lines, ±1 line window (`lib/catalog-lyric-unit.ts`); optional AI curation 5 words / 6–35s / 2–8 lines (`lib/moments/validate-curated-moments.logic.ts`). User Compose — single line or adjacent paragraph (`components/compose-line-picker.tsx`); no substring.

**Proposed (PUBLIC):** One **standard** spec doc: system moments ≥4 words, user picks any full line(s); promote/curate may be stricter (**INTERNAL**). **Future user range inside line (Proposed):** Word-level timestamps via interpolated `start_sec`/`end_sec` + picker UI; needs Scott approval for catalog schema.

---

## 7. Upload to catalog

**Today (PUBLIC):** Studio upload → R2 audio/artwork → `songs.status=processing` → Whisper (`app/api/whisper`) → tag-vibes (`app/api/tag-vibes`) → `lyric_lines` + vibes → `status=live`. Shown when live on Discover/song page; Shorts if `shorts_enabled` + eligible moment + env flag.

**Checks before live:** Required artwork; audio URL; Whisper or manual lyrics; vibes written. **Needs Scott's approval:** Human review gate vs auto-live.

---

## 8. Privacy

**Today:** Signed-out Shorts — up to 5 plays, feed return in `localStorage` (`lib/margo-feed-return.ts`), resonate ids in `localStorage` on feed; PostHog/Vercel cookieless only if keys set. Signup links Supabase user → `profiles`. Settings — privacy toggles + `DELETE /api/delete-account` (`app/settings/page.tsx`).

**Proposed (PUBLIC):** Document what anonymous telemetry is stored (no email in analytics props); on signup link anonymous play counts only in aggregate; **reset** clears local feed return + resonate cache; **delete** removes account per API.

---

## 9. PUBLIC vs INTERNAL summary

| Topic | PUBLIC | INTERNAL |
|-------|--------|----------|
| Shorts rotation | One highlight/song/day; fair artist mix; ~20 clips | Hash seeds, `computeMaxPerArtist`, 200-row prefetch |
| Trending badge | “More listens and resonates lately” | P90 formula, smoothing, regional pools |
| Fairness | No domination | Gini monitoring, resonate boost cap |
| Region | Country + your languages | IP header mapping, blend ratios |
| Moments | Vibe-tagged highlights | OpenAI prompts, dedup tiers |

**Open question for Scott:** Shorts **opt-in** per song (`shorts_enabled`) vs **default-on with notice** — Today default-on in schema with artist toggle (**Needs Scott's approval** for product policy).