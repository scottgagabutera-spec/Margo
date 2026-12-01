# Phone regression checklist (~10 taps)

Run on **iPhone Safari** after each release candidate:

1. **Cold sign-in** — no “Sign In” flash before avatar in top chrome / You tab.
2. **Feed** — first paint within ~3s on LTE; scroll position restores after leaving and returning.
3. **Discover** — tab opens without long blank screen.
4. **You (own profile)** — opens from tab bar; lyrics tab loads without hanging.
5. **Other profile** — tap author from feed; header and posts appear.
6. **New sign-up (email)** — lands in `/welcome` step 1; complete name + role + vibes.
7. **OAuth sign-in** — Google or Discord returns to intended page or welcome if new.
8. **Mid-onboarding return** — sign out during welcome, sign back in → returns to welcome flow.
9. **Hub / notifications** — signed-out gate only when actually signed out.
10. **Admin** — non-operator cannot use `/admin`; operator cookie does not skip server gate.