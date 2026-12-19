---
name: Static silent startup splash
description: Keep the startup screen static and silent without muting unrelated app audio.
---

The startup splash is a static screen on native and web. Do not add splash motion or sound; preserve unrelated app audio such as listing videos.

**Why:** The user requested that all startup-splash animation be removed.

**How to apply:** Build splash changes as a static React Native view. Keep app-wide audio configuration needed for video playback.
