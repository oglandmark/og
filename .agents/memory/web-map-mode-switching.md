---
name: Web map iframe rendering and mode switching
description: Reliable map rendering and style control across the proxied Explore iframe.
---

For the web map overlays, update the active same-origin Blob iframe through its exposed map-mode setter after it loads; use channel-scoped `postMessage` only as a pre-load fallback.

**Why:** Real taps in the Replit-proxied preview showed that scoped messages did not reliably trigger the map-style handler, while calling the frame setter changed the Mapbox tiles.

**How to apply:** Keep a direct frame API and a scoped pre-load fallback for same-origin web map frames. Keep React Native WebView mode switching on `injectJavaScript`, and reassess if a frame becomes cross-origin.

In Expo web previews, create generated map-document Blob URLs inside a client-side effect and revoke them during cleanup; do not render a server-created Blob URL through `srcDoc`.

**Why:** The server-rendered URL used the non-browser `blob:nodedata` scheme and left the map iframe blank in the proxied preview.

**How to apply:** Memoize the map HTML, create the object URL in an effect after hydration, set it as the iframe source, and revoke it when the HTML changes or the component unmounts.