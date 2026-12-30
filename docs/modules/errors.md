# `errors`

`0-integrations/errors` defines coded errors that never include provider response bodies, credentials, or request URLs.

## Error classes

- **`ProviderHttpError`** — Carries `code` (`rejected`, `rate_limited`, `not_found`, `invalid_response`, `unavailable`, `request_failed`), HTTP `status` (or `null`), sanitized `detail` (or `null`), and `retryAfterMs` (wait in ms from `Retry-After` or declared entry wait headers/body fields, or `null`). A call the shared `pace` refused has `rate_limited`, `status` `null`, `detail` `paced`, and the wait the store answered as `retryAfterMs`.
- **`GrantRevoked`** — Thrown when an OAuth grant is revoked or rejected on refresh (`invalid_grant`).
  - Note: providers that repeat `redirect_uri` on refresh also return `invalid_grant` if the redirect URI changed. Always pass the original `redirectUri` and treat `GrantRevoked` carefully before deleting connections.
- **`RefreshBusy`** — Thrown when another caller still holds the refresh lock after 5 seconds and no valid token is stored; retry later.
- **`ConnectionChanged`** — Thrown by [`disconnect`](handler.md#open-disconnect--lifecycle-helpers) when a token refresh or a reconnect saved a new grant while it ran. The connection is still there with that grant; call `disconnect` again.
- **`SecretUnavailable`** — Thrown when the vault cannot unwrap a tenant key or decrypt a secret (for example a missing KEK version), or the store has a connection without its secret.

Map these codes to your own user-facing messages and reconnect flows (or use [`handler`](handler.md)'s `errorResponse` and [`screen`](screen.md)'s `wordsFor`).
