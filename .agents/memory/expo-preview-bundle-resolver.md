---
name: Expo preview bundle routing
description: Distinguish Expo Go's native bundle host from shared web/API routing when preview requests time out.
---

For Expo previews, set `REACT_NATIVE_PACKAGER_HOSTNAME` to `REPLIT_EXPO_DEV_DOMAIN`; keep local admin authentication on the Expo same-origin API route. If the public property feed must read production directly, Laravel CORS must explicitly allow the Replit Expo host family and GET only. Editing the workspace config does not change a separately deployed Hostinger API; confirm the deployed preflight before removing any local fallback.

For the current mobile integration, only public property, detail, and agent reads use Hostinger. Keep login and all writes on the local preview API unless the user explicitly changes this scope.

**Why:** The local SQLite preview can be connected but empty, and the production API may reject browser requests from the Replit Expo origin. Mixing local auth with production public listings requires separate API bases; direct production fetches only work after the external CORS config is deployed.

**Why:** The user chose public browsing only for the current mobile integration so preview actions cannot create or alter Hostinger accounts or listings.

**How to apply:** Verify Expo launch-asset routing and the live API's `OPTIONS` response for the actual preview origin. Keep auth and mutations on the local API; normalize live media against `https://www.oglandmark.com`. If external CORS cannot be updated, use only narrow read-only local proxy routes guarded to local preview.

For an Expo Router browser preview mounted below a path prefix, set `expo.experiments.baseUrl` to that prefix (for OG Landmark, `/mobile`). A healthy Metro `/status` and working native Expo root do not prove the browser subpath resolves.

**Why:** The web-preview server returned `+not-found` at `/mobile/` while both Expo workflows and the root route were healthy; Router needed the matching base URL.

**How to apply:** Test the browser's exact artifact preview path, add the matching web base URL, then restart both managed Expo and web-preview services. Keep the native Expo-domain root and service routing unchanged.

Cold native and web Metro bundles for this app can take over two minutes; a device may report that it cannot connect while the first bundle is still compiling, even when `/status` is healthy.

**Why:** Initial iOS and web bundles exceeded the preview client's wait window; after Metro finished compiling, the Expo domain rendered the app.

**How to apply:** After a workflow restart, wait for the first `iOS Bundled` or `Web Bundled` completion before judging the preview. Keep Metro running while verifying rather than restarting during compilation.