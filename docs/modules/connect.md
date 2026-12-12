# `connect`

`startConnect(entry, options?)` starts the sign-in flow for any catalogue entry (returning `{ kind: 'form', fields }` for key/token entries or `{ kind: 'redirect', url, codeVerifier?, values }` for OAuth 2, with `codeVerifier` omitted when `pkce: false`), and `finishConnect(entry, input)` completes it and returns `{ secret, values, account }`.

> If you mount [`handler`](handler.md), it calls `connect` for you and manages state cookies, PKCE verifiers, and encrypted storage. Use `connect` directly only when building your own routes.

## Sign-in flows

### API key

```ts
import { aircall } from '0-integrations/catalogue/aircall';
import { finishConnect, startConnect } from '0-integrations/connect';

const { fields } = await startConnect(aircall); // fields to render
const { secret, values, account } = await finishConnect(aircall, { secret: { apiToken }, values: { apiId }, fetch });
// secret: { apiToken } to seal; values: { apiId } to store; account: { id, name }
```

- Reads only declared fields (`secret` for secret fields, `values` for plain fields). Missing required fields throw `connect_field_required`; invalid types or choices throw `connect_field_invalid`.
- Applies `default` values and sets blank `optional` fields to `''`.
- Runs the entry's account lookup when available. `unverified: true` means the key was saved without a provider request, as for Exa and Granola. Check it with an appropriate call before use. A checked key can still have `account: null` when the provider supplies no stable ID.

### Token exchange (`kind: 'token'`)

Providers like Zoom, PayPal, and Metabase use a form just like API keys, then exchange those credentials for short-lived tokens via [`tokenSource`](oauth.md#a-token-entry-tokensource):

```ts
import { metabase } from '0-integrations/catalogue/metabase';
import { client } from '0-integrations/client';
import { finishConnect } from '0-integrations/connect';
import { tokenSource } from '0-integrations/oauth';

// Once, at sign-in:
const { secret, values, account } = await finishConnect(metabase, { secret: { password }, values: { host, username } });

// Once per connection, outside any request handler:
const api = client(metabase, { token: tokenSource(metabase, { secret, values }), values });

export async function handler() {
  return api.json('/user/current');
}
```

Keep one `tokenSource` per connection for the process lifetime so calls reuse the cached token.

### OAuth 2

1. Call `startConnect(entry, { clientId, redirectUri, state, values? })` → returns `{ kind: 'redirect', url, codeVerifier?, values }` (`codeVerifier` is present unless `pkce: false`).
   - **Keep `codeVerifier` (when present) and `values` on the server** keyed by `state`. Redirect the browser to `url` only.
2. In your callback route (after verifying `state`), call `finishConnect(entry, { client, code, redirectUri, codeVerifier?, values?, callback?, fetch?, onRevokeFailed })`.
   - Exchanges the code, enforces `requireGranted` scopes if declared, and runs `identify`.
   - On scope or identify failure, revokes the new grant best-effort (unless `reusesGrant: true`) and reports revoke errors to `onRevokeFailed`.
   - Pass `callback: url.searchParams` for entries that save callback params (like QuickBooks' `realmId`).
   - For `form_post` callbacks, ensure your state cookie works on cross-site POST (`SameSite=None`).

To customize scopes, derive an entry:
```ts
defineProvider({ ...google, scopes: { default: ['https://www.googleapis.com/auth/gmail.readonly'] } });
```

Pass `appKey` to `finishConnect` for entries whose templates name `{appKey}`. `fetch` defaults to [`guardedFetch`](client.md#the-address-guard) on user-typed hosts (`http.host: '*'`). See [HubSpot](hubspot.md) for a full OAuth connect test example.

## An entry with two sign-ins

Entries like Linear or ClickUp declare OAuth 2 first and an API key second. Use `signInWith(entry, kind)` from `0-integrations/catalogue` to pick a specific sign-in, store `kind` on the connection, and pass `signInWith(entry, kind)` on every later `client`, `refreshGrant`, or `revokeGrant` call.

```ts
import { signInWith } from '0-integrations/catalogue';
import { linear } from '0-integrations/catalogue/linear';
import { client } from '0-integrations/client';
import { finishConnect, startConnect } from '0-integrations/connect';

// OAuth 2 (default first sign-in):
const { url, codeVerifier } = await startConnect(linear, { clientId: oauthClient.clientId, redirectUri, state });
const { secret, account } = await finishConnect(linear, { client: oauthClient, code, redirectUri, codeVerifier, onRevokeFailed: report });

const api = client(linear, { token: secret.accessToken });
const titles: string[] = [];
for await (const issue of api.issues.list({ teamId, first: 50 })) titles.push(issue.title);

// API key instead:
const key = signInWith(linear, 'key');
const own = await finishConnect(key, { secret: { apiKey } });

// Re-narrow on every later call using the stored kind:
const later = client(signInWith(linear, kept.kind), { token: kept.token });
```

Later sign-ins can declare their own `fields` and `baseUrl` (for example Outline's self-hosted key). Always re-narrow with the stored `kind` so tokens never hit the wrong host.

## OAuth 2 on the person's own server

Self-hosted OAuth providers (like Mattermost) put authorize and token URLs on a user-supplied `host`. Register a separate OAuth client per server and look it up by the server-stored `values.host` — never trust the callback query.

```ts
import { mattermost } from '0-integrations/catalogue/mattermost';
import { client } from '0-integrations/client';
import { finishConnect, startConnect } from '0-integrations/connect';
import { refreshGrant, revokeGrant } from '0-integrations/oauth';

const registered = clients.get(host);
if (registered === undefined) throw new Error('not_registered_on_this_server');
const start = await startConnect(mattermost, { clientId: registered.clientId, redirectUri, state, values: { host } });
pending.set(state, { codeVerifier: start.codeVerifier, values: start.values });

// In the callback:
const kept = pending.get(state);
const own = kept && clients.get(kept.values.host);
if (kept === undefined || own === undefined) throw new Error('unknown_state');
const { secret, values } = await finishConnect(mattermost, {
  client: own, code, redirectUri, codeVerifier: kept.codeVerifier, values: kept.values, onRevokeFailed: report,
});

const api = client(mattermost, { token: secret.accessToken, values });
const renewed = await refreshGrant(mattermost, own, refreshToken, { values });
await revokeGrant(mattermost, { ...secret, client: own, values });
```

## OAuth 2 on the host its token answer names

Providers like Wrike return the account's data-center host inside the token response. `finishConnect` validates it against `http.host`, runs `identify` against it, and returns it in `values` (for example `{ host: 'app-eu.wrike.com' }`). Store those `values` alongside the grant and pass them to `client`, `refreshGrant`, and `revokeGrant`.

## Google and Microsoft

- **Google:** Account ID is the lowercased Gmail address. Enforces `requireGranted` scopes. Declares no revoke (Google's endpoint revokes all scopes for the entire project); call `https://oauth2.googleapis.com/revoke` yourself if you want project-wide revocation. Apps in "Testing" expire refresh tokens after 7 days.
- **Microsoft:** Account ID is the lowercased immutable Graph `id` (never `mail`, preventing nOAuth spoofing). Rotates refresh tokens on every refresh and has no per-app revoke endpoint.
- **Atlassian (`jira`, `confluence`, `jiraservicemanagement`):** Register a separate OAuth 2 app per product; re-consenting to the same app replaces earlier scopes.
