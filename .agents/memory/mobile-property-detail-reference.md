---
name: Mobile property detail reference
description: Visual and data constraints for matching the supplied OG Landmark property-detail PDF.
---

Use the supplied four-page PDF as the visual source of truth for the mobile property details page. Match its bold sans-serif hierarchy, blue and gold accents, rounded gallery and thumbnails, standard map default, vertically stacked listing metadata, and light floating contact bar. Keep existing property actions available. Use the PDF's WhatsApp green only within this page when needed for visual fidelity.

Show ownership and documents only when listing data supplies them. Show verification only when the listing's verified flag is true; do not infer checklist claims from that flag. Show coordinates only when the API supplied a valid coordinate pair, never from a fallback map center.

**Why:** The user corrected an earlier pass because it changed only some colors and still did not closely follow the supplied reference. The displayed listing values and verification checklist in the PDF are examples, so copying unsupported claims would be misleading. The user also asked for street maps to remain the default across the app, with satellite enabled only after an explicit choice.

**How to apply:** Compare the full page against all four reference pages after the startup splash. Keep every map in street mode unless the user selects satellite, and keep page-specific styling and truthful listing data.
