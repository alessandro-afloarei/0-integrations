# `connect`

`startConnect(entry, options?)` starts sign-in for any catalogue entry (`{ kind: 'form', fields }` for key/token entries, or `{ kind: 'redirect', url, codeVerifier?, values }` for OAuth 2). `finishConnect(entry, input)` completes it and returns `{ secret, values, account }`.

> If you mount [`handler`](handler.md), it calls `connect` for you and manages state cookies, PKCE verifiers, and encrypted storage. Use `connect` directly only when building your own routes.

## Sign-in flows

### API key

```ts
import { aircall } from '0-integrations/catalogue/aircall';
import { finishConnect, startConnect } from '0-integrations/connect';

const { fields } = await startConnect(aircall);
const { secret, values, account } = await finishConnect(aircall, { secret: { apiToken }, values: { apiId }, fetch });
// secret: { apiToken } to seal; values: { apiId } to store; account: { id, name }
```

- Reads only declared fields (`secret` for secret fields, `values` for plain fields). Missing required fields throw `connect_field_required`; invalid types or choices throw `connect_field_invalid`. Applies `default` values and sets blank `optional` fields to `''`.
- Runs the entry's account lookup when available. `unverified: true` means no provider check was run (for example Exa and Granola). A checked key can still have `account: null` when the provider returns no stable ID.

### Token exchange (`kind: 'token'`)

Providers like Zoom, PayPal, and Metabase take form credentials and exchange them for short-lived tokens via [`tokenSource`](oauth.md#a-token-entry-tokensource):

```ts
import { metabase } from '0-integrations/catalogue/metabase';
import { client } from '0-integrations/client';
import { finishConnect } from '0-integrations/connect';
import { tokenSource } from '0-integrations/oauth';

const { secret, values } = await finishConnect(metabase, { secret: { password }, values: { host, username } });
// Create once per connection (outside request handlers) so the cached token is reused:
const api = client(metabase, { token: tokenSource(metabase, { secret, values }), values });
```

### OAuth 2

1. Call `startConnect(entry, { clientId, redirectUri, state, values? })` → `{ kind: 'redirect', url, codeVerifier?, values }` (`codeVerifier` is omitted when `pkce: false`). Store `codeVerifier` and `values` on the server keyed by `state`; redirect the browser to `url` only.
2. In your callback route (after verifying `state`), call `finishConnect(entry, { client, code, redirectUri, codeVerifier?, values?, callback?, fetch?, onRevokeFailed })`.
   - Exchanges the code, enforces `requireGranted` scopes if declared, and runs `identify`.
   - On scope or identify failure, revokes the new grant best-effort (unless `reusesGrant: true`) and reports errors to `onRevokeFailed`.
   - Pass `callback: url.searchParams` for entries that save callback params (like QuickBooks' `realmId`). For `form_post` callbacks, set `SameSite=None; Secure` on your state cookie.

Pass `appKey` when entry templates reference `{appKey}`. `fetch` defaults to [`guardedFetch`](client.md#the-address-guard) on user-typed hosts (`http.host: '*'`). Add scope sets with `withScopes(entry, ['...'])`. To replace defaults, use `defineProvider({ ...entry, scopes: { default: [...] } })`. See the [HubSpot OAuth test](../../src/hubspot/hubspot.test.ts).

## An entry with two sign-ins

Entries like Linear or ClickUp declare OAuth 2 first and an API key second. Use `signInWith(entry, kind)` from `0-integrations/catalogue` to pick a mode, store `kind` on the connection, and re-narrow with `signInWith(entry, kind)` on every later `client`, `refreshGrant`, or `revokeGrant` call (later modes may override `fields` and `baseUrl`):

```ts
import { signInWith } from '0-integrations/catalogue';
import { linear } from '0-integrations/catalogue/linear';
import { client } from '0-integrations/client';
import { finishConnect } from '0-integrations/connect';

const key = signInWith(linear, 'key');
const { secret } = await finishConnect(key, { secret: { apiKey } });
const api = client(key, { token: secret.apiKey });
```

## Self-hosted OAuth 2 servers

Self-hosted OAuth providers (like Mattermost) put authorize and token URLs on a user-supplied `host`. Register a separate OAuth client per server and look it up by the server-stored `values.host` — never trust the callback query. Pass those saved `values` to `finishConnect`, `client`, `refreshGrant`, and `revokeGrant`.

## OAuth 2 on the host its token answer names

Providers like Wrike return the account's data-center host inside the token response. `finishConnect` validates it against `http.host`, runs `identify` against it, and returns it in `values` (for example `{ host: 'app-eu.wrike.com' }`). Store those `values` alongside the grant and pass them to `client`, `refreshGrant`, and `revokeGrant`.

## Provider notes

- **Google / Microsoft:** See [Google](google.md) and [Microsoft](microsoft.md).
- **Atlassian (`jira`, `confluence`, `jiraservicemanagement`):** Register a separate OAuth 2 app per product; re-consenting to the same app replaces earlier scopes.
