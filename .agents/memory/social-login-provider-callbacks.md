---
name: Social login provider callbacks
description: Apple OAuth callback requirements for native and Android sign-in.
---

For Apple web OAuth that requests `name` or `email` scopes, use `response_mode=form_post` and accept the callback as an HTTPS POST. For Android, exchange the code and verify the ID token on the server, then redirect the app with a short-lived one-time ticket rather than putting the provider token in the deep link.

**Why:** Apple requires `form_post` when the authorization request includes scopes; a query callback will fail. Keeping the identity token on the server also limits exposure in mobile URLs.

**How to apply:** Keep the registered Apple callback URL HTTPS and exactly matched to the Services ID configuration. Keep native iOS verification server-side as well, and consume Android tickets once.
