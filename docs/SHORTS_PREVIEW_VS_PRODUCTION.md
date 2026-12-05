# Shorts: what you are seeing (production vs PR preview)

**Production** (`main`, e.g. margo-silk.vercel.app) and **PR preview** (Vercel deploy for an open pull request) are **not the same build** until the PR is merged.

## As of December 2026

| | **Production (`main`)** | **PR #442 branch** (`cursor/shorts-uniform-layout-58e9`) |
|--|-------------------------|------------------------------------------------------------|
| Lyric display | `lib/feed-shorts-lyric-presentation.ts` — canvas `presentLyricText`, per-line wrap, **px font sizes** | `lib/lyric-moment-presenter.ts` — **one rule** for rows + **cqw** sizing, one line per row |
| Pager / scroll | Older snap stride (slide height only) | Shell stride, scroll parity, `#441` seen pin |
| Stories dock | Inline `right: 12px` (beats Shorts CSS) | Class-based `.margo-stories-dock` in `globals.css` |

**If Shorts still look inconsistent on the live site, that is expected:** the fix is on the PR, not merged.

## How to preview the fix

1. Open https://github.com/scottgagabutera-spec/Margo/pull/442
2. In **Checks** or the Vercel bot comment, open **Preview Deployment** (not production).
3. Ensure Vercel has `NEXT_PUBLIC_MARGO_FEED_SHORTS_ENABLED=true` for that preview.
4. Hard refresh or private window (avoids stale **JS bundle**). Shorts **seen** / **mute** use `localStorage` — they affect **order**, not typography.

## After merge

Squash-merge PR #442 → `main` → confirm production Vercel deploy → phone smoke list in PR description.