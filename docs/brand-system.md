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
| Action menu (2–6 rows) | Button overflow / profile dots | `presentation="popover"` — 220–260px宽, anchored to trigger, 25% scrim |
| Confirm / single action | Delete, unfollow, visitor report | `variant="confirm"` — centered card, max 320px |
| Long / sheet | Legacy action sheets, signature owner sheet | `presentation="sheet"` — bottom sheet, 45% scrim |

Popover row height: **44px**. Sheet row height: **48px** (`--margo-menu-row-h`).

CSS class: `margo-profile-surface-section-title`. Canonical constants: `PROFILE_BRAND.sectionTitle` in `lib/profile-surface-tokens.ts`.