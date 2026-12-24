---
name: Mobile polish guardrails
description: Durable UI rules for extending the OG Landmark Expo app without changing its product identity or creating invalid web markup.
---

Use shared semantic tokens and reusable controls for mobile UI. Legacy mobile pages should use the Homepage palette: pale blue-gray (#F3F5F9) canvases, white cards, navy text, bright-blue actions and selections, and gold accents. Use the user-approved navy-backed app icon with its white mark; use the transparent white mark on navy for Android adaptive artwork. Use the approved OG Landmark house-and-OG symbol and wordmark across the mobile app and website, with navy artwork on light surfaces and creamy-white artwork on dark/photo surfaces. Keep the former three-pillar mark out of the product. The Home header must show the full “OG LANDMARK” wordmark beside the mark; keep app icons symbol-only and use symbol-only marks in other compact headers unless requested otherwise. Interactive property cards must keep their image, favorite, share, and media controls outside the body detail press target; do not nest pressable controls inside another pressable.

Guest Post an Ad copy should address anyone publishing a property, not label the user only as a seller.

**Why:** The user clarified that the guest listing page is for users generally, not only sellers.

**How to apply:** Use neutral language about accounts, publishing a property, and reaching buyers or tenants; avoid seller-only labels in guest-facing copy.

For property-listing selection UI, use premium flat 2D Feather line icons rather than emoji glyphs, with navy treatments only.

Render the branded native `RefreshControl` only on iOS and Android; omit it on web.

**Why:** In the Replit Expo browser preview, passing the native refresh control to Home's `ScrollView` left the Home screen blank while its tab bar remained visible. Guarding the prop on web restored Home and the onboarding-to-Home flow.

**How to apply:** For shared list screens, keep pull-to-refresh on native platforms and set the `ScrollView` refresh control to `undefined` on web.

Preserve existing bottom-tab destinations, order, and behavior during Profile redesigns; restyle the bar when explicitly requested.

**Why:** The user asked to retain the current navigation while updating the Profile screen.

**How to apply:** Update Profile content without rebuilding or rearranging the tabs; apply only requested visual changes to the shared bar.

Guest Profile keeps six locked activity shortcuts and the public Settings links inline on the same page, including separate Privacy Policy and Terms & Conditions entries.

**Why:** The user supplied the desired Profile layout and later asked for a standalone Privacy Policy page beside Terms & Conditions.

**How to apply:** Keep Saved Properties, Saved Searches, Search Alerts, Scheduled Visits, My Inquiries, and Recently Viewed in Your Activity; keep Language, Help & Support, About, Privacy & Security, Privacy Policy, and Terms & Conditions below Settings.

**Why:** The user asked to polish property listing and use premium 2D icons.

**How to apply:** Keep iconography consistent across property-type categories, selection tiles, and listing progress, and use semantic colors instead of one-off hardcoded palettes.

**Why:** The user confirmed the roof/house + OG artwork as the official mark, later requested cream mobile surfaces and navy accents, then explicitly asked for a navy-only mobile logo. The three-pillar mark must remain removed throughout the app. The Expo Go loading view's label is the configured project name, not the in-app splash; changing it also changes the installed app's display name. The app is also rendered on web through React Native Web, where nested pressables become nested HTML buttons and produce hydration/runtime errors. Central tokens keep the visual language consistent across the many legacy screens.

**How to apply:** Extend `PolishedUI` and the semantic color/layout tokens before adding one-off controls. Use the official roof/house + OG mark in #001F3F on light surfaces and its white inverse on dark surfaces. Keep the three-pillar artwork out of active app, web, portal, legal-page, and icon assets. Keep cards borderless while retaining accessible outlines for inputs and selection controls. For cards, make the body the detail target and leave media/action controls as sibling press targets. Respect reduced-motion settings in shared animations, except the official logo mark, which the user explicitly wants animated on iOS even when Reduce Motion is enabled; keep that override local to the logo.

The newly uploaded house-and-OG symbol and “OG LANDMARK” wordmark are the official logo across the website and mobile app. Use navy artwork on light surfaces and creamy-white artwork on dark or photo surfaces; use the symbol alone for icons and compact placements, and the full wordmark for larger brand placements. Do not use the former teal-and-gold mark.

**Why:** The user designated the new upload as the official logo for both products on December 19, 2026.

**How to apply:** Keep both transparent contrast variants available, preserve the official wordmark in visible brand lockups, and leave unrelated page layouts unchanged.

Mobile page canvases use #F3F5F9 with white cards, blue actions, and restrained gold accents; the static startup splash keeps the reference blue gradient and white logo. Keep the approved navy app-icon background.

**Why:** On December 21, 2026, the user asked for all older mobile app pages, including Privacy Policy and similar screens, to match the Homepage theme.

**How to apply:** Use the Homepage semantic palette on legacy routes while keeping the startup splash static and edge-to-edge. Preserve other app logo animations and the app icon.

Use “Business Associate” and “Business Associates” in visible mobile copy. Preserve the existing role codes, API fields and values, routes, and internal identifiers; map public labels at the display layer.

**Why:** The user requested professional replacement of visible “Agent” wording without changing app or API behavior.

**How to apply:** Update English and Urdu display copy and accessibility labels, while keeping internal role values and data contracts unchanged.

**Why:** The user requested a looping animation on the OG-and-roof mark in the mobile app, starting ten seconds after each page opens.

**How to apply:** Keep this motion on the shared logo mark, restart its delay when a page gains focus, stop it when focus leaves, and leave the separate wordmark unanimated. Nested tab headers should receive the parent screen's focus state explicitly; enable the web animation opt-in where the Replit preview should show it.

**Why:** The Profile header's nested logo stayed static when its own focus hook did not start reliably, and web animation is opt-in for the shared mark.

Native status-bar icons do not support an arbitrary brand tint on iOS or Android; use the OS dark-content mode on a light status-bar area, and preserve intentional hiding in immersive full-screen media.

**Why:** The user requested navy system icons, but native status-bar APIs expose dark/light treatments rather than an exact custom icon color. Dark icons need a light area behind them to remain legible.

**How to apply:** Set the shared Expo status bar to dark content and Android's native status-bar style to `dark-content`. Do not draw substitute battery, signal, or time icons.

User-facing mobile alerts and text prompts should use the Homepage blue, gold, white, and navy palette instead of OS-styled alert cards. Keep true operating-system permission dialogs native.

**Why:** The user explicitly included native app alerts and prompts in the mobile popup restyle so every app-owned overlay feels consistent.

**How to apply:** Route app-owned confirmation, validation, and text-entry alerts through the shared branded dialog while preserving their callbacks and input values. Do not replace camera, location, or notification permission prompts owned by iOS or Android.