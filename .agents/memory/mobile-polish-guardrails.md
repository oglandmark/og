---
name: Mobile polish guardrails
description: Durable UI rules for extending the OG Landmark Expo app without changing its product identity or creating invalid web markup.
---

Use shared semantic tokens and reusable controls for new mobile UI. Use #F8F9FB page canvases, creamy-white (#FFFDF7) cards, Navy Blue (#001F3F) accents, a cream-backed navy app icon, and the existing cream startup splash. Use the newly approved OG Landmark house-and-OG symbol and wordmark across the mobile app and website, with navy artwork on light surfaces and creamy-white artwork on dark/photo surfaces. Keep the former three-pillar mark out of the product. The Home header must show the full “OG LANDMARK” wordmark beside the mark; keep app icons symbol-only and use symbol-only marks in other compact headers unless requested otherwise. Keep the animated app-opening splash visible for at least 7 seconds; do not restore a separate static logo-only native splash image. Interactive property cards must keep their image, favorite, share, and media controls outside the body detail press target; do not nest pressable controls inside another pressable.

For property-listing selection UI, use premium flat 2D Feather line icons rather than emoji glyphs, with navy treatments only.

Render the branded native `RefreshControl` only on iOS and Android; omit it on web.

**Why:** In the Replit Expo browser preview, passing the native refresh control to Home's `ScrollView` left the Home screen blank while its tab bar remained visible. Guarding the prop on web restored Home and the onboarding-to-Home flow.

**How to apply:** For shared list screens, keep pull-to-refresh on native platforms and set the `ScrollView` refresh control to `undefined` on web.

Preserve existing bottom-tab destinations, order, and behavior during Profile redesigns; restyle the bar when explicitly requested.

**Why:** The user asked to retain the current navigation while updating the Profile screen.

**How to apply:** Update Profile content without rebuilding or rearranging the tabs; apply only requested visual changes to the shared bar.

Guest Profile keeps six locked activity shortcuts and the five public Settings links inline on the same page.

**Why:** The user supplied the desired Profile layout and clarified those options should remain on the page.

**How to apply:** Keep Saved Properties, Saved Searches, Search Alerts, Scheduled Visits, My Inquiries, and Recently Viewed in Your Activity; preserve Language, Help & Support, About, Privacy & Security, and Terms & Privacy below Settings.

**Why:** The user asked to polish property listing and use premium 2D icons.

**How to apply:** Keep iconography consistent across property-type categories, selection tiles, and listing progress, and use semantic colors instead of one-off hardcoded palettes.

**Why:** The user confirmed the roof/house + OG artwork as the official mark, later requested cream mobile surfaces and navy accents, then explicitly asked for a navy-only mobile logo. The three-pillar mark must remain removed throughout the app. The Expo Go loading view's label is the configured project name, not the in-app splash; changing it also changes the installed app's display name. The app is also rendered on web through React Native Web, where nested pressables become nested HTML buttons and produce hydration/runtime errors. Central tokens keep the visual language consistent across the many legacy screens.

**How to apply:** Extend `PolishedUI` and the semantic color/layout tokens before adding one-off controls. Use the official roof/house + OG mark in #001F3F on light surfaces and its white inverse on dark surfaces. Keep the three-pillar artwork out of active app, web, portal, legal-page, and icon assets. Keep cards borderless while retaining accessible outlines for inputs and selection controls. For cards, make the body the detail target and leave media/action controls as sibling press targets. Respect reduced-motion settings in shared animations, except the official logo mark, which the user explicitly wants animated on iOS even when Reduce Motion is enabled; keep that override local to the logo.

The newly uploaded house-and-OG symbol and “OG LANDMARK” wordmark are the official logo across the website and mobile app. Use navy artwork on light surfaces and creamy-white artwork on dark or photo surfaces; use the symbol alone for icons and compact placements, and the full wordmark for larger brand placements. Do not use the former teal-and-gold mark.

**Why:** The user designated the new upload as the official logo for both products on December 19, 2026.

**How to apply:** Keep both transparent contrast variants available, preserve the official wordmark in visible brand lockups, and leave unrelated page layouts unchanged.

Mobile page canvases use #F8F9FB; keep cream for the startup splash and app-icon background, and keep creamy-white cards unchanged.

**Why:** The user asked for #F8F9FB instead of cream on app pages.

**How to apply:** Change shared page-background tokens and page-level fallbacks; do not recolor cards or the splash animation unless the user asks.

**Why:** The user requested a looping animation on the OG-and-roof mark in the mobile app, starting ten seconds after each page opens.

**How to apply:** Keep this motion on the shared logo mark, restart its delay when a page gains focus, stop it when focus leaves, and leave the separate wordmark unanimated. Nested tab headers should receive the parent screen's focus state explicitly; enable the web animation opt-in where the Replit preview should show it.

**Why:** The Profile header's nested logo stayed static when its own focus hook did not start reliably, and web animation is opt-in for the shared mark.

Native status-bar icons do not support an arbitrary brand tint on iOS or Android; use the OS dark-content mode on a light status-bar area, and preserve intentional hiding in immersive full-screen media.

**Why:** The user requested navy system icons, but native status-bar APIs expose dark/light treatments rather than an exact custom icon color. Dark icons need a light area behind them to remain legible.

**How to apply:** Set the shared Expo status bar to dark content and Android's native status-bar style to `dark-content`. Do not draw substitute battery, signal, or time icons.