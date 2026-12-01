## What changed


## Critical flows checked

- [ ] Sign-in / auth chrome
- [ ] Feed + return position
- [ ] You / own profile
- [ ] Other profiles
- [ ] Discover
- [ ] Onboarding (email + OAuth)
- [ ] Uploads / studio
- [ ] Notifications / Hub
- [ ] `/admin` gate + operator hint cookie

_How:_ phone (`docs/regression-checklist.md`) and/or `npm run test:regression-critical`

## Tests added


## Roll back

See `docs/release-rollback.md` — promote previous Vercel Production deployment; revert merge on `main` if needed.