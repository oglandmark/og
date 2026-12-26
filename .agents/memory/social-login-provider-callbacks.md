---
name: Social login provider callbacks
description: Apple OAuth callback requirements for native and Android sign-in.
---

For Apple web OAuth that requests `name` or `email` scopes, use `response_mode=form_post` and accept the callback as an HTTPS POST. For Expo Go, keep Google authorization-code exchange on the server and return only a short-lived one-time ticket through a host-allowlisted Expo deep link; do not use the deprecated AuthSession proxy or put provider tokens in links.

**Why:** Apple requires `form_post` when the authorization request includes scopes; a query callback will fail. Expo Go cannot register the app's own OAuth scheme, and the old Expo proxy is deprecated for security and reliability. Server-side code exchange and one-time tickets keep provider tokens off mobile URLs.

**How to apply:** Keep each HTTPS callback exactly matched to its provider console. Validate Expo Go return links against the current preview host, store state and nonce server-side, verify provider tokens on the server, and consume one-time tickets once.
