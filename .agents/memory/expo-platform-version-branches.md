---
name: Expo platform release versions
description: Keep iOS and Android user-facing versions distinct when a static Expo config serves both releases.
---

Expo uses the top-level `version` as the user-facing version for both iOS and Android. `android.version` is not a platform-specific override. When both platforms must ship different user-facing versions and the project must keep a static `app.json`, use separate release branches with the appropriate top-level version for each build.

**Why:** An Android build used the shared iOS version because the platform-specific-looking field was ignored, so a correct AAB required a separate Android release branch.

**How to apply:** Before building, verify the Expo config schema and the resulting build metadata. Keep platform-specific bundle IDs and build numbers unchanged, and build each release from the branch with its intended top-level version.
