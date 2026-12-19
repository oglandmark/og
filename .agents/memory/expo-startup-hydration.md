---
name: Expo startup hydration
description: Preventing slow auth and storage hydration from keeping the native Expo splash visible indefinitely.
---

Native startup must not depend indefinitely on the API session check. Restore a cached user identity when available and release the startup loading gate with a bounded watchdog; later token validation can still clear an invalid session.

**Why:** Expo Go preview can reach a slow or unreachable production API while restoring a stale token, leaving the app visually stuck behind its startup splash even though the JavaScript bundle loaded successfully.

**How to apply:** Keep the auth hydration timeout separate from request timeouts, preserve the cached identity only as a temporary rendering fallback, and keep protected API calls responsible for final token enforcement.

## Startup screen

Keep the static, silent JavaScript splash visible for six seconds after its layout and logo are ready, and until auth and navigation are ready. Show no spinner or interim loading UI. Keep auth hydration bounded so a slow API cannot leave the splash visible indefinitely.

**Why:** The user later replaced the animated splash request with a six-second static splash and direct Home entry.

**How to apply:** Start the six-second visibility timer after the splash assets are ready, but do not remove the overlay until auth and navigation are also ready. Preserve the color-only native launch screen and show no interim loading indicator.

## First-install onboarding

Skip onboarding during startup and open Home after the splash, including on a fresh install. Keep the onboarding screen only if it is needed for a future explicit route.

**Why:** On December 19, 2026, the user asked to open Home directly after the six-second splash.

**How to apply:** Do not make startup routing depend on whether onboarding was previously completed.