# Margo brand system (profile surface source of truth)

Profile-scale tokens live in `lib/profile-surface-tokens.ts` and `app/profile/profile-surface.css`. **Every UI PR that changes these values must update this document in the same PR.**

## Fonts

| Role | Family | Usage |
|------|--------|--------|
| UI chrome | Geist Sans (`--font-geist-sans`) | Stats labels, buttons, body, handles |
| Lyrics | Lora (`--font-lora`) | Signature lyric, feed lyric lines |
| Display / sections | Sora (`--font-sora`) | Profile name, stats values, **section titles**, content tabs |
| Wordmark | Sora 700 | `MargoLogo` only |

## Text scale (five sizes only)

All profile surface copy uses these pixel steps only: **20 / 16 / 14 / 13 / 11**.

| Token | rem | px | Use |
|-------|-----|-----|-----|
| `type.name` | 1.25rem | 20 | Display name |
| `type.stat` | 1rem | 16 | Stat numbers |
| `type.body` | 0.875rem | 14 | Section titles, tab labels, lyric body |
| `type.btn` | 0.8125rem | 13 | Buttons, handles, tile titles |
| `type.label` | 0.6875rem | 11 | Stat labels, metadata |

## Spacing

| Token | px | Use |
|-------|-----|-----|
| `padX` | 16 | Page horizontal padding; section titles align to this edge |
| `sectionGap` | 12 | Between major profile blocks |
| `innerGap` | 8 | Inside blocks (title → content, action row gap) |

## Radii

| Token | px |
|-------|-----|
| `radiusBtn` | 10 |
| `radiusCard` | 12 |
| `radiusAvatar` | 18 |

## Buttons (profile action row)

| Property | Value |
|----------|--------|
| Height | 36px visible (`btnH`), **44px minimum touch** |
| Label size | 13px (`btnFont` / `type.btn`) |
| Font | Geist Sans, weight 500 |
| Radius | `radiusBtn` (10px) |

## Icons (profile chrome)

| Rule | Value |
|------|--------|
| Stroke width | **1.6** (Margo icon components) |
| In buttons | **18px** |
| Top bar menu | **20px** |
| Owner row overflow | **20px** (`FeedIconMore`, unchanged) |
| Private lock on lyric meta | **16px**, muted color |

## Gold rule

Use `--gold` **only** for:

1. The **one primary action** per screen (e.g. Follow, or Studio on own artist profile),
2. The **active** primary tab or favorites chip,
3. The **role label** (artist badge line).

Everything else: neutral borders and text; secondary actions use outline/ghost styles.

## Section titles (Songs, Memories, Favorites)

| Property | Value |
|----------|--------|
| Font | Sora |
| Size | 14px (`type.body` / 0.875rem) |
| Weight | 600 (semi-bold) |
| Color | `var(--text)` |
| Align | Left, flush with 16px page padding (no extra inset) |
| Margin below | 6px (`--profile-section-title-gap` / `PROFILE_BRAND.sectionTitle.marginBottomPx`) |

## Framed secondary actions (profile action row)

| Token | Value |
|-------|--------|
| `--margo-frame-border` | `1px solid rgba(255,255,255,0.30)` |
| `--margo-frame-fill` | `rgba(255,255,255,0.06)` |

Applied to Edit profile, Message, Share, and Following (secondary follow state) on the profile surface.

## Profile tile scale (mobile)

| Token | px |
|-------|-----|
| `--profile-song-tile` | 80 |
| `--profile-memory` | 88 |
| `--profile-signature-h` | 44 |
| `--profile-fav-avatar` | 44 |

## Menu presentations (`MargoMenuSheet`)

| Category | When | Presentation |
|----------|------|----------------|
| Action menu (2–6 rows) | Card overflow, profile account ⋯, lyric owner ⋯ | `presentation="popover"` — **no title**, width **220–260px**, radius **16px**, border `var(--margo-frame-border)`, surface `var(--margo-frame-fill)` |
| Confirm / destructive | Delete lyric, unfollow | `variant="confirm"` — centered card, max 320px |
| Long / sheet | Signature owner sheet, photo picker, profile edit pickers | `presentation="sheet"` — bottom sheet, 45% scrim |

**Popover rows:** icon **20px**, label **14px Geist**, row height **44px**, white text; **Delete / Block / Report** only in red (`tone="destructive"`). Thin separator (`separatorBefore`) immediately before the first destructive row.

Account menu rows: Account settings, Studio (when artist), Sign out — same row spec, existing icons unchanged.

Lyric owner menu: Make private (lock) or Make public (unlock), separator, Delete (trash, red) → centered delete confirm.

Popover scrim: **25%**. Sheet row height: **48px** (`--margo-menu-row-h`).

## Report dialog (`ReportDialog`)

Single shared component for post and profile reports (replace legacy `MargoReportDialog` / inline sheet UIs).

| Property | Value |
|----------|--------|
| Layout | Centered card, **max-width 360px**, scrim **55%** (page stays visible behind) |
| Title | **Report**, 16px semibold |
| Subtitle | **Why are you reporting this?**, 13px muted |
| Reasons | Rows **48px** with chevron — tap sends immediately (no radios, no Submit) |
| Reasons list | Spam, Harassment, Inappropriate content, Impersonation, Other |
| Other | 3-line note field + Send |
| Reason tap | No chevrons; pressed row highlight, **16px** spinner right, other rows **40%** opacity + disabled; subtitle **Sending...** for ≥**400ms** |
| After send | **180ms** opacity crossfade to **40px** check circle, title **Thanks** (16 semibold), line **We will review it.** (13 muted), **Done** |
| Error | Return to reason list with inline message + **Retry** (rows re-enabled) |
| Other | Note field fades in + autofocus; **Send** uses same spinner while sending |
| Motion | `prefers-reduced-motion`: opacity-only transitions, no spinner rotation |
| Card | **Stable min-height** (~300px panel) across states |
| Confirm dialogs | While server request runs: primary shows spinner + disabled; secondary disabled; scrim/Escape cannot dismiss |
| Close control | **36px** top-right (disabled while sending) |

## Profile external links row

Under bio, above stats (`margo-profile-block--links`): **24px** icons, **16px** gap, **36px** tap target, left-aligned with **16px** page padding. Order: Spotify → Apple Music → YouTube → Instagram → TikTok → X → remaining. Show up to **5** icons, then **+N** chip opening the same popover menu (icon + name rows). Header keeps back + ⋯ only — **no** social icons in the header. Tabs offset estimate adds **36px** when `hasProfileLinksRow` is set.

CSS class: `margo-profile-surface-section-title`. Canonical constants: `PROFILE_BRAND.sectionTitle` in `lib/profile-surface-tokens.ts`.

## Depth pages (Settings, Edit profile, Studio, upload)

Shared tokens: `lib/depth-page-brand.ts` (same **20/16/14/13/11** scale, **16px** horizontal pad, **12px** card radius, **12px** section gap).

| Property | Value |
|----------|--------|
| Section titles | Sora **14px** semibold — sentence case, not uppercase |
| Field labels | Geist **11px** muted — sentence case |
| Inputs | **13px**, **12px** radius, **40px** min height (artist links **36px** compact) |
| Groups | `depthRowGroup` — bordered **12px** radius, tight vertical padding (no 24px card slabs) |
| Confirms | `MargoMenuSheet` `variant="confirm"` (discard, delete) |

Promote queue candidates and resolved posts (published / failed / rejected) leave the Studio list after **2 hours** (`PROMOTE_CANDIDATE_EXPIRY_MS`, `PROMOTE_RESOLVED_RETENTION_MS` in `lib/promote/types.ts`).