# Profile media backfill (GitHub Actions)

Manually copy profile `avatar_url` / `cover_url` still on Supabase Storage to R2. **Does not delete** Supabase objects.

## Required repository secrets (names only)

| Secret | Used when |
|--------|-----------|
| `NEXT_PUBLIC_SUPABASE_URL` | dry-run and apply |
| `SUPABASE_SERVICE_ROLE_KEY` | dry-run and apply |
| `R2_ACCOUNT_ID` | apply only |
| `R2_ACCESS_KEY_ID` | apply only |
| `R2_SECRET_ACCESS_KEY` | apply only |
| `R2_BUCKET_NAME` | apply only |
| `NEXT_PUBLIC_MARGO_MEDIA_PUBLIC_HOST` | apply only (optional; default `audio.trymargo.com`) |

## Run

1. GitHub → **Actions** → **Profile media backfill (Supabase → R2)** → **Run workflow**
2. Choose **dry-run** first, then **apply**
3. After apply, download the **profile-media-migrate-*** artifact (`profile-media-migrate.jsonl` mapping)

## Rollback

Download the artifact and run locally with the same secrets:

```bash
node scripts/migrate-profile-media-supabase-to-r2.mjs --rollback=./profile-media-migrate.jsonl
```