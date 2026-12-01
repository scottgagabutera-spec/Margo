# Roll back a bad Vercel deploy

1. Open [Vercel → Margo project → Deployments](https://vercel.com).
2. Find the **last known-good Production** deployment (green, before the bad release).
3. Open its ⋮ menu → **Promote to Production** (instant rollback; no rebuild).
4. Confirm `main` commit on GitHub matches what you expect; if the bad change is already merged, revert the merge commit on `main` and deploy normally so history matches production.
5. Smoke the phone checklist in `docs/regression-checklist.md` (items 1–5 minimum).
6. If data migrations ran, assess separately — Vercel rollback does **not** undo Postgres.