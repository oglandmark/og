---
name: Social login provider callbacks
description: Apple OAuth callback requirements for native and Android sign-in.
---

For Apple web OAuth that requests `name` or `email` scopes, use `response_mode=form_post` and accept the callback as an HTTPS POST. For Expo Go, keep Google authorization-code exchange on the server and return only a short-lived one-time ticket through a host-allowlisted Expo deep link; do not use the deprecated AuthSession proxy or put provider tokens in links. OAuth start, provider callback, and one-time-ticket exchange must use the same API/cache so state, nonce, and ticket lookups remain available.

**Why:** Apple requires `form_post` when the authorization request includes scopes; a query callback will fail. Expo Go cannot register the app's own OAuth scheme, and the old Expo proxy is deprecated for security and reliability. A Replit start request followed by a production callback loses server-side OAuth state unless both APIs share storage.

**How to apply:** Keep each HTTPS callback exactly matched to its provider console. Send start, callback, and ticket exchange to one API; validate Expo Go return links against the current preview host, store state and nonce server-side, verify provider tokens on the server, and consume one-time tickets once.

For native iOS and Android Google sign-in, `useIdTokenAuthRequest` may complete an authorization-code exchange after `promptAsync()` resolves. Consume the hook's response tuple for the exchanged ID token; the prompt promise can contain only the code and leave the user on Login if treated as the final token response.

**Why:** Native Google authorization can succeed while the app still has no ID token at the point the prompt promise resolves.

**How to apply:** Keep the native prompt pending, then submit the ID token from the hook response state after code exchange; preserve the Expo Go server-ticket path separately.
