# `credentials`

`credentials` reads stored secrets (`readSecret`) and refreshes OAuth 2 tokens safely under a lock (`accessToken`). If you mount [`handler`](handler.md), `app.open()` handles this for you.

## Exports

- **`readSecret(...)`** — Opens a sealed API key or token secret from a `SecretStore` and `Vault`.
- **`accessToken({ connectionId, secrets, vault, withLock, provider, refresh, rejected? })`** returns the access token. For renewable grants with an issue time it refreshes in the final 10% of the lifetime, at most 15 minutes early. It uses the lock `<entry id>:refresh:<connectionId>` and compare-and-swap saves.
  - An older grant without `issuedAt`, or one without a refresh token, stays usable until expiry or explicit rejection. A rejected or expired grant with no refresh token raises `GrantRevoked`.
  - Lock lease defaults to `http.timeoutMs + 30s` (60s default) so concurrent callers don't double-spend single-use refresh tokens.
  - On a refused refresh, re-reads for up to 5 seconds (every 500 ms) in case another caller saved a newer token before throwing `GrantRevoked`.
  - If the lock is busy and the current token is still valid, serves it. Otherwise it waits up to 5 seconds (re-reading every 500 ms) for the token the other caller saves, then throws `RefreshBusy`.
  - Never deletes the connection on `GrantRevoked`. For providers that repeat `redirect_uri` on refresh, keep passing the connection's original `redirectUri`.
- **`lockFrom(keys)`** — Builds a `WithLock` lease from any `Keys` store (`postgresKeys`, `redisKeys`, or `memoryKeys`).

## The `Keys` contract

A `Keys` store holds short-lived string keys (up to 512 chars) and values (up to 8 KiB), judged by the store's own clock:

- **`add(key, value, ttlSeconds)`** — Atomically inserts only if no live key exists (`ttlSeconds >= 1` integer).
- **`get(key)`** returns the live string, including an empty string, or `null` for a missing or expired key. Leave its value and expiry unchanged. Required when a configured webhook uses delivery IDs or deauthorization. All bundled adapters support it.
- **`take(key, value?)`** — Atomically deletes and returns the value (when `value` is passed, only if it matches).
- **`pace(key, intervalMs, ask?)`** (optional) — Reserves the next send slot for `key` on the store's clock and resolves with the milliseconds to wait. With `{ maxWaitMs }`, a longer wait is refused: the store reserves nothing and still resolves with the full wait. With `{ holdMs }`, after a rate limit, it reserves nothing, pushes the clock to at least `now + holdMs` and resolves with 0. All times are integers from 1 to 86,400,000. `integrations().open` uses it for a connection with a request interval, and its clients always send `maxWaitMs` ([`client`](client.md)). A call that gives up while it waits still uses its slot. Because a longer wait is refused, the queue is never longer than the accepted wait plus one interval, and clears within that time. A hold moves the clock for callers that ask later, not for those already waiting. A store error before a send fails the call and sends nothing. All bundled adapters support it. A `Keys` you wrap yourself must pass `pace` through, or each client falls back to its own clock without an error.

The library reserves key prefixes `lock:`, `connect:`, `webhook:`, `mcp-auth:`, `approval:`, and `pace:`. Keep your own app keys on separate prefixes if sharing the store, and verify custom stores with `checkKeys` from [`testing`](testing.md).
