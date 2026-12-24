---
name: Notification delivery pipeline
description: Durable rules for OG Landmark notification records, deduplication, preferences, and push delivery.
---

All notification sources, including legacy admin broadcasts, should pass through the same per-user notification creation and delivery pipeline. Deduplication keys must be namespaced by recipient so one event is deduplicated independently for each eligible user. Soft deletion is user-scoped and must not remove another user's copy.

**Why:** A shared pipeline prevents lifecycle-triggered pushes and older broadcast routes from creating duplicate system alerts or bypassing notification-center history and preferences.

**How to apply:** When adding a new property, project, announcement, or account event, resolve recipients first, create one durable record per recipient, then send push only when that recipient's preferences and delivery frequency allow it.

OG Landmark requires both a notification-center record and a push when an Admin publishes or approves a property, or when a user receives a message. Deliver to the affected property owner, eligible listing audience, or message recipient.

**Why:** The product owner explicitly expects these property and message events to appear in the app's notification center and as device pushes.

**How to apply:** Keep each event in the shared server delivery pipeline, and refresh the mobile notification center when a foreground push arrives.

Global broadcasts should target registered, active accounts with an active push token and granted notification permission. Anonymous app installations are not part of the audience.

**Why:** The user chose registered users only and declined anonymous-device notifications.

**How to apply:** Keep push tokens associated with signed-in users. A download alone is not a notification recipient.

App event alerts and one welcome notification for each new registered account should send automatically.

**Why:** The user explicitly selected both app event alerts and new-user welcome notifications for automatic delivery.

**How to apply:** Keep event notifications on the shared delivery pipeline, and create the welcome notification at verified signup; defer its push until the account registers an opted-in device.

The mobile notifications client must accept both Laravel's user-scoped bare array and the older Node API's paginated `{ items, ... }` response. Normalize both at the API boundary so a valid Laravel response cannot make the notification screen render with an undefined list.

**Why:** The mobile app uses the Laravel API, whose current notifications endpoint returns an array, while the older Node endpoint returns pagination metadata.

**How to apply:** Keep response-shape handling in a pure, tested normalization helper and preserve category filtering and pagination for array responses.

When API traffic is proxied to Laravel, Laravel must own scheduled announcement delivery against the canonical `app_data` document. Do not run the legacy Node scheduler at the same time; both runtimes can overwrite the same JSON snapshot.

**Why:** A second scheduler or database-backed startup path can race Laravel API writes and lose notification or listing updates.

**How to apply:** Configure the Laravel scheduled command and Hostinger's minute-level cron before relying on scheduled broadcasts. Keep the Node database disconnected while Laravel is primary; restore it only as part of a rollback.

Laravel scheduled callback events must have an explicit name before `withoutOverlapping()` is chained; otherwise Artisan fails while bootstrapping the console routes.

**Why:** The current Laravel scheduler throws a `LogicException` when a callback has no description/name, so even `route:list` and tests fail before they run.

**How to apply:** Chain `name('stable-event-name')` before `withoutOverlapping()`, then verify Artisan boots and the schedule is registered.