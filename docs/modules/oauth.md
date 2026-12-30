# `oauth`

OAuth 2 and token exchange use the sign-in rules in each [catalogue entry](catalogue.md).

## Exports

| Export | Purpose |
|---|---|
| `authorizeUrl(entry, options)` | Builds the consent URL from `scopes`, `state`, and `codeChallenge` (required unless `pkce: false`). Prefer [`startConnect`](connect.md) for defaults + PKCE generation. |
| `pkcePair()` | Generates a PKCE `{ verifier, challenge }` pair. |
| `exchangeCode(entry, client, options)` | Exchanges an authorization code for a `Grant` plus declared `tokenAnswer.*` values. |
| `refreshGrant(entry, client, refreshToken, options?)` | Refreshes a grant at `refreshUrl` (else `tokenUrl`), keeping the previous refresh token if omitted. |
| `revokeGrant(entry, options)` | Revokes a grant via RFC 7009, API request, or client-authenticated revoke. |
| `tokenSource(entry, options)` | Caching token function for `kind: 'token'` entries (Zoom, PayPal, Metabase). |

## Key behaviors

- **Client auth (`clientAuth`):** Default sends `client_id` + `client_secret` in body; `'basic'` uses RFC 6749 §2.3.1 form-encoded HTTP Basic (letters, digits and `*-._` stay as they are, a space is `+`, everything else is percent-encoded); `'basicRaw'` uses raw HTTP Basic (rejects `:` in `clientId`); `'none'` is public client (`{ clientId }` + required PKCE).
- **Encoding & headers:** `json: true` sends JSON instead of form bodies. `exchangeParams` apply to code exchange only. `headers` apply to exchange, refresh, and RFC 7009 revoke (rejecting auth/cookie/host/content-type/framing headers).
- **Host safety:** All URLs validate against `http.host`; user-typed hosts default to [`guardedFetch`](client.md#the-address-guard). Exchange, refresh, and RFC 7009 revoke never follow redirects and cap response bodies at 10 MiB.
- **Errors:** Exchange `400`/`401`/`403` → `ProviderHttpError('rejected')` (never `GrantRevoked`). Refresh/revoke `429` → `rate_limited`, `5xx` → `unavailable` (neither retried). `revokeGrant` treats `2xx`, `invalid_grant`, `goneErrors`, RFC 7009 `404`, and entries without `revoke` as success. Secrets and codes are never echoed.
- **Expiring grants & scopes:** Preserve both `issuedAt` and `expiresAt` so [`credentials`](credentials.md) won't renew short grants immediately. Entries setting `grantedScopes: 'scopes'` (such as [HubSpot](hubspot.md#oauth-2-connect)) expose `Grant.grantedScopes` (`string[]`, `null` if malformed, or omitted if absent). Pass `redirectUri` on refresh when `repeat` includes `'redirect_uri'`.

## A `token` entry: `tokenSource`

`tokenSource(entry, { secret, values, appKey?, fetch? })` returns a caching `token` function for `client()`:

```ts
import { signInWith } from '0-integrations/catalogue';
import { zoom } from '0-integrations/catalogue/zoom';
import { client } from '0-integrations/client';
import { tokenSource } from '0-integrations/oauth';

const s2s = signInWith(zoom, 'token');
// Build once per connection (outside request handlers) and reuse:
const api = client(s2s, { token: tokenSource(s2s, { secret, values }), values });
```

- Pass `values` returned by `finishConnect` (defaults are not auto-applied).
- Fetches on first call, deduplicates concurrent fetches, and renews on a qualifying 401 or in the final 10% of token lifetime (at most 60s early). Failed requests are never cached; `400`/`401`/`403` throws `rejected`. Short-lived tokens stay in process memory while the vault holds only `secret`.
