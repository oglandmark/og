---
name: EAS iOS internal builds
description: Requirements for non-interactive EAS internal iOS builds in this workspace.
---

For an internal iOS build, configure Expo's remote credentials before starting the non-interactive build: a distribution certificate plus an Ad Hoc provisioning profile that includes the app identifier, intended device UDIDs, and any entitlements the app requests. A certificate alone is not enough. An APNs key is separate from the provisioning profile's Push Notifications capability; the key can be omitted for signing, but push delivery will not be configured.

Pin the build image to a currently supported Xcode version compatible with the React Native native project. Do not assume the EAS runner's default Xcode is new enough; inspect the Install Pods/Xcode log when CocoaPods reports a minimum-version requirement.

**Why:** The Expo build callback runs non-interactively, so it cannot stop for Apple login or create missing credentials, and its default runner image may lag behind the project's React Native requirement.

**How to apply:** Complete credentials setup in the Expo project first, register the test devices, ensure the Ad Hoc profile carries required capabilities, and select a compatible EAS image before retrying. Keep App Store submission disabled for internal IPA requests.

For a production/store IPA, the non-interactive EAS worker also needs a validated Apple Distribution certificate and a provisioning profile associated with that certificate. An unrelated or unvalidated profile makes the signing phase fail before an IPA is produced.

**Why:** EAS rejected a store build when the distribution certificate was not validated and the provisioning profile was not associated with the uploaded certificate.

**How to apply:** Verify the App Store distribution certificate and matching App Store provisioning profile in the Expo project's iOS credentials before retrying a production build; do not submit unless requested.

Do not ask the user to manually enter a certificate Team ID; the Expo credentials UI derives it from the uploaded certificate. A `Valid` badge alone does not prove that the non-interactive production build will associate that certificate with its provisioning profile.

**Why:** The certificate UI had no manual Team ID field, and the linked EAS project's Store build history did not contain a successful production build despite a live app being reported.

**How to apply:** Check the exact Expo project's build history and signing logs before advising credential replacement. If a live App Store build is cited but is absent from that project's history, ask whether it came from this EAS project or another build flow.

The user confirms that the existing live App Store app was built from this same Expo project.

**Why:** The user explicitly confirmed the project identity after the EAS build history showed no successful Store build.

**How to apply:** Treat the project identity as confirmed. If build history still lacks the successful Store build, investigate how that build was uploaded or whether EAS history is incomplete rather than assuming a different Expo project.
