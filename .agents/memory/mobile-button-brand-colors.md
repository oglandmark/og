---
name: Mobile button brand colors
description: User direction for cream surfaces, navy accents, and gold highlights across OG Landmark mobile.
---

Use cream (#F7F2E5) for the app background, creamy white (#FFFDF7) for cards and secondary surfaces, and the splash gradient (#004D91 → #013D7C → #011748) for navy-filled mobile UI surfaces. Keep #D6A33A as a gold highlight. Do not add green or dark-gold UI accents. Preserve the supplied logo colors and existing semantic status colors. Keep solid navy (#001F3F) for text, icons, borders, shadows, and official logos.

**Why:** The user asked for cream backgrounds and creamy-white cards, then explicitly chose the splash gradient for all navy-filled mobile surfaces while keeping text, icons, borders, shadows, and official logos solid for readability. The later Home-only sage exception was explicitly replaced by the user’s request to use the app’s blue palette.

**How to apply:** Use the shared gradient surface component for navy-filled buttons, selected states, panels, chips, badges, and overlays. Preserve existing translucency, use white foregrounds where needed, keep light cards and page backgrounds unchanged, and keep semantic status colors distinct.

Blue-filled buttons and blue accents on property cards should use a premium liquid-glass treatment while creamy card bodies remain unchanged.

**Why:** The user explicitly requested a full premium liquid-glass treatment for the mobile app's blue buttons and blue property-card areas.

**How to apply:** Apply the treatment consistently through shared mobile controls and property-card components. Prefer translucent brand-blue gradients and restrained highlights over GPU-heavy blur so Android remains responsive.

Primary CTA buttons should use the Log In gradient (#0060C0 → #00377F → #00254B) with a shared restrained shadow. Keep navigation tabs, map icons, and selected filters unchanged.

**Why:** The user chose all primary CTAs for this treatment and explicitly excluded navigation tabs, map icons, and selected filters.

**How to apply:** Use the shared CTA control style for primary actions; retain the existing utility treatment for map and selection controls.

Third-party sign-in marks may keep their official provider colors, but only inside the mark; surrounding buttons and surfaces must stay within the OG Landmark palette.

**Why:** The user asked to reproduce the Login reference, which uses Google's red G and a navy Apple option with a white A.

**How to apply:** Use semantic tokens for provider marks and do not spread provider colors to button fills, borders, or page backgrounds.
