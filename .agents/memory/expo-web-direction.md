---
name: Expo web direction attributes
description: Keep RTL/LTR direction valid in the Expo web preview and native app.
---

In this workspace's Expo web preview, do not set `direction` as a React Native style property on a `View` or `ScrollView`. Pass the React Native Web `dir` attribute on web, and let `I18nManager` handle native layout direction.

**Why:** Expo Router's web renderer rejects `direction` in a style object and fails route rendering, even though the native app may accept that style property.

**How to apply:** Use `dir="rtl"` or `dir="ltr"` as a web-only component prop for root direction and horizontal controls. Keep application-specific alignment explicit through `isRTL`, `textAlign`, and `flexDirection`.
