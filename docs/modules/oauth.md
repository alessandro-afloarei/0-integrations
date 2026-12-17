# `oauth`

OAuth 2 and token exchange use the sign-in rules in each [catalogue entry](catalogue.md).

## Exports

| Export | Purpose |
|---|---|
| `authorizeUrl(entry, options)` | Builds the consent URL from explicit `scopes`, `state`, and caller-supplied `codeChallenge` (required unless `pkce: false`). For automatic defaults and PKCE generation, use [`startConnect`](connect.md). |
| `pkcePair()` | Generates a PKCE `{ verifier, challenge }` pair. |
| `exchangeCode(entry, client, options)` | Exchanges an authorization code for a `Grant` plus only the `tokenAnswer.*` fields the entry reads. |
| `refreshGrant(entry, client, refreshToken, options?)` | Refreshes a grant at `refreshUrl` (else `tokenUrl`). Keeps the previous refresh token if the provider omits a new one. |
| `revokeGrant(entry, options)` | Revokes a grant via RFC 7009, a provider API request, or a client-authenticated revoke request. |
| `tokenSource(entry, options)` | Caching token function for `kind: 'token'` entries (Zoom, PayPal, Metabase). |

## Key behaviors

- **Client authentication (`clientAuth`):**
  - Default: `client_id` + `client_secret` in request body.
  - `'basic'`: HTTP Basic with form-encoded credentials (RFC 6749 §2.3.1).
  - `'basicRaw'`: HTTP Basic with raw credentials (refuses `:` in `clientId`).
  - `'none'`: Public client (`{ clientId }` only; PKCE is required).
- **Encoding & params:** `json: true` sends JSON instead of form-encoded bodies. `exchangeParams` are sent on code exchange only and cannot override engine parameters. `headers` (on `oauth2`) sends required request headers (such as `Notion-Version` or sandbox staging tokens using `{appKey}`) on code exchange, refresh, and RFC 7009 revoke while rejecting auth, cookie, host, content-type, and framing headers.
- **Typed `values`:** `authorizeUrl` and `exchangeCode` accept plain fields; `refreshGrant`, `revokeGrant`, and `tokenSource` accept the connection's saved `values`. Generic wrappers over `Entry` should pass `redirectUri` on refresh (required when `repeat` includes `'redirect_uri'`).
- **Host safety:** Every OAuth URL is validated against `http.host`. User-typed hosts default `fetch` to [`guardedFetch`](client.md#the-address-guard). Code exchange, refresh, and RFC 7009 revokes never follow redirects.
- **Error classification:**
  - Code exchange `400`/`401`/`403` (or `errors.failed` 200) → `ProviderHttpError('rejected')` (never `GrantRevoked`).
  - Refresh / revoke `429` → `rate_limited` with `retryAfterMs`; `5xx` → `unavailable`; neither is retried.
  - `revokeGrant` treats `2xx`, `invalid_grant`, declared `goneErrors`, RFC 7009 `404`, and entries with no `revoke` as success. Pass `signal` to bound revoke duration.
  - Secrets, codes, and Basic headers are never echoed in error details.

Expiring OAuth 2 grants include `issuedAt` in epoch milliseconds and `expiresAt` as an ISO timestamp. Preserve both when storing the grant. [Credential refresh](credentials.md) uses the issue time to avoid renewing a short grant immediately.

An OAuth 2 entry with `grantedScopes: 'scopes'` on its sign-in (currently [HubSpot](hubspot.md#oauth-2-connect)) exposes a valid `scopes` array as `Grant.grantedScopes` on code exchange and refresh. An explicit `[]` stays empty. A malformed value gives `null` and an omitted field stays absent. The SDK never fills it from requested scopes or an earlier grant.

## A `token` entry: `tokenSource`

`tokenSource(entry, { secret, values, appKey?, fetch? })` returns a `token` function for `client()` that exchanges credentials for a short-lived token and caches it in memory:

```ts
import { signInWith } from '0-integrations/catalogue';
import { zoom } from '0-integrations/catalogue/zoom';
import { client } from '0-integrations/client';
import { tokenSource } from '0-integrations/oauth';

// Zoom's Server-to-Server sign-in, second after its OAuth 2.
// Build once per connection (outside any request handler) and reuse:
const s2s = signInWith(zoom, 'token');
const api = client(s2s, { token: tokenSource(s2s, { secret, values }), values });

export async function handler() {
  return api.json('/users/me'); // reuses cached token
}
```

- Pass the `values` returned by `finishConnect` (`tokenSource` does not apply field defaults).
- Fetches on the first call, then renews on a qualifying 401 or in the last 10% of the token lifetime, at most 60 seconds early. Clients sharing this source observe the same expiry. The token exchange accepts positive seconds or a string of digits in `expires_in`. An omitted lifetime leaves the token cached until rejection.
- Deduplicates concurrent token requests; failed requests are not cached.
- Never retries or follows redirects; `400`/`401`/`403` throws `rejected`. The short-lived token stays in process memory while the vault stores only the long-lived `secret`.
