---
name: Expo startup hydration
description: Preventing slow auth and storage hydration from keeping the native Expo splash visible indefinitely.
---

Native startup must not depend indefinitely on the API session check. Restore a cached user identity when available and release the startup loading gate with a bounded watchdog; later token validation can still clear an invalid session.

**Why:** Expo Go preview can reach a slow or unreachable production API while restoring a stale token, leaving the app visually stuck behind its startup splash even though the JavaScript bundle loaded successfully.

**How to apply:** Keep the auth hydration timeout separate from request timeouts, preserve the cached identity only as a temporary rendering fallback, and keep protected API calls responsible for final token enforcement.

## Startup screen

Keep the static, silent JavaScript splash visible for three seconds after its layout and logo are ready, and until auth and navigation are ready. Show no spinner or interim loading UI. Keep auth hydration bounded so a slow API cannot leave the splash visible indefinitely.

**Why:** The user chose first-launch onboarding after the three-second splash and direct Home entry on later launches.

**How to apply:** Start the three-second visibility timer after the splash assets are ready, but do not remove the overlay until auth and navigation are also ready. Preserve the color-only native launch screen and show no interim loading indicator.

## First-install onboarding

Show the three-screen onboarding after the three-second splash on first launch, then open Home after the user finishes or skips. On later launches, open Home directly. Keep completion in AsyncStorage.

**Why:** The user chose first-launch onboarding after the splash instead of optional screens.

**How to apply:** Read the completion flag before resolving the initial Home route. Route only a new user through onboarding and preserve direct Home entry after completion; keep existing route guards and readiness checks intact.