# `handler`

`integrations(config)` from `0-integrations/handler` gives you one Web `Request -> Response` handler for sign-in (OAuth 2, API key, token), webhooks, and connection management, plus `open` and `disconnect` for server code. Runs on Node 22+.

## Quickstart

```ts
import postgres from 'postgres'; // or pg
import { linear } from '0-integrations/catalogue/linear';
import { integrations } from '0-integrations/handler';
import { postgresKeys, postgresStore, type Query } from '0-integrations/postgres';
import { keySource } from '0-integrations/vault';

const sql = postgres(env.DATABASE_URL);
const query: Query = (text, params) => sql.unsafe(text, params);

export const app = integrations({
  entries: [linear],
  baseUrl: 'https://app.example.com/api/integrations',
  store: postgresStore(query), // apply the migrations in docs/modules/postgres.md first
  keys: postgresKeys(query),
  keySource: keySource({ 1: process.env.INTEGRATIONS_KEK_1 }), // openssl rand -base64 32
  oauth: { linear: { client: { clientId: env.LINEAR_CLIENT_ID, clientSecret: env.LINEAR_CLIENT_SECRET } } },
  user: request => session(request), // { tenantId, ownerId } | null
  returnTo: '/settings/integrations',
  onRevokeFailed: error => { report(error); },
});

// Next.js (Node runtime), app/api/integrations/[...all]/route.ts:
export const GET = app.handler, POST = app.handler, DELETE = app.handler;

// Open a typed client in server code:
const api = await app.open(linear, connectionId, owner); // null if missing or not theirs
const issue = await api?.issues.get({ id: issueId });
```

1. Register `<baseUrl>/callback/<id>` as the OAuth redirect URI.
2. Start a connect with a `POST` form to `<baseUrl>/connect/<id>` (or mount [`react`](react.md) / [`screen`](screen.md)).
3. On completion, the user lands on `returnTo` with `?connected=<id>&provider=<entry>` or `?error=<code>&provider=<entry>`.

Works on any Node 22+ Web-Request framework (Next.js Node runtime, Hono via `c.req.raw`). For plain `node:http`, see [The Node bridge](#the-node-bridge).

## The config

`integrations()` copies OAuth settings, app keys, and webhook secrets at startup. Invalid options throw a `TypeError` whose message is the error code. Pass `entries` directly or `as const` so TypeScript infers each OAuth client shape (public clients accept `{ clientId }`; confidential clients also require `clientSecret`). For a separately typed config, use `IntegrationsConfig<typeof entries>`.

| Field | Type | Required | Purpose | Validation errors |
|---|---|---|---|---|
| `entries` | `readonly Entry[]` | Yes | Offered providers (uses first sign-in; pass `signInWith(entry, 'key')` to override). | `entry_duplicate`, `app_field_unplaced` |
| `baseUrl` | `string` | Yes | Mount origin + path (HTTPS, or HTTP on loopback; no trailing `/`, query, or fragment). | `base_url_invalid` |
| `store` | `ConnectionStore` | Yes | Stores connections and wrapped tenant keys ([your own store](#your-own-store)). | — |
| `keys` | `Keys` | Yes | Expiring keys for pending connects, webhook dedupe, and refresh locks. Webhooks with delivery IDs or deauthorization require `get`. | `keys_get_missing` |
| `keySource` | `KeySource` | Yes | Versioned 32-byte KEKs, or [keys in a KMS](vault.md#keep-the-key-in-a-kms) ([`vault`](vault.md)); must write format 2. | `key_format_unsupported` |
| `user` | `(req: Request) => Promise<Owner \| null>` | Yes | Returns `{ tenantId, ownerId }` or `null`. Called on every user route, never cached. | — |
| `returnTo` | `string` | Yes | Same-origin path starting with `/` (existing query kept except `connected`, `error`, `provider`, `field`). | `return_to_invalid` |
| `onRevokeFailed` | `(error: unknown) => void` | Yes | Called when best-effort revoke fails during cleanup or `disconnect`. | — |
| `onEvent` | `(event: IntegrationEvent) => void \| Promise<void>` | No | Structured lifecycle observer (`connection.*`, `token.*`, `webhook.*`, `revoke.failed`) with allowlisted error codes only; errors are isolated. | — |
| `onCall` | `(call: ConnectionCall) => void \| Promise<void>` | No | Told of each call to a provider once it has ended, with every try it took ([`opentelemetry`](opentelemetry.md#without-opentelemetry-oncall)). Errors are ignored. | — |
| `oauth` | `Record<id, { client, values? }>` | Per OAuth 2 entry | OAuth client credentials and app-pinned plain values. | `oauth_client_missing`, `oauth_value_missing` |
| `appKeys` | `Record<id, string>` | If entry uses `{appKey}` | App-level API key issued by the provider. | — |
| `webhooks` | `{ secrets?, onDelivery }` | No | Delivery callback, and by entry the secrets of the address all its customers share (`string` or `readonly string[]` for rotation). For [an address of each connection's own](#a-webhook-address-for-each-connection) no secret is given here. | — |
| `fetch` | `typeof fetch` | No | Tests only. Defaults to `guardedFetch` for user-typed hosts. | — |

## Routes

`P` is the path portion of `baseUrl`. Every response sets `cache-control: no-store`. Error bodies are `{ "error": "<code>" }` (plus `"field"` on form-field connect errors). Unknown routes return `404 route_unknown`.

| Route | Auth / Checks | Responses |
|---|---|---|
| `GET P/providers` | Session | `200 [{ id, name, categories, kind, fields, help? }]`; `401 unauthenticated` |
| `POST P/connect/:id` (OAuth 2) | Same `Origin`, session, form or empty body (≤ 2 KiB) | `303` to provider consent (sets state cookie); validation errors redirect `303` to `returnTo?error=...`; `403`, `401`, `404`, `413`, `415` |
| `POST P/connect/:id` (key/token) | Same `Origin`, session, `application/json` (≤ 1 MiB) | `201 { connection, account, unverified? }`, `400 { error, field? }`, `403`, `401`, `404`, `413`, `415` |
| `GET`/`POST P/callback/:id` | State cookie | `303` to `returnTo` with `connected` or `error` + `provider` (clears cookie); `404 provider_unknown` |
| `GET`/`POST P/webhooks/:id`, `P/webhooks/:id/:connection` | Signed delivery (≤ 1 MiB), at the second with the connection's own secret | `200`, challenge answer, `401`, `404 webhook_unknown`, `413`, `503 delivery_in_progress` |
| `GET P/connections` | Session | `200 [{ id, provider, kind, account, unverified?, status, lastError, lastRefreshedAt }]` (oldest first), `401` |
| `DELETE P/connections/:id` | Same `Origin`, session | `204`, `404 connection_unknown`, `409 connection_changed`, `403`, `401` |

- Entries with no key check return `unverified: true` until a checked sign-in replaces the credential (`account: null` alone only means the provider returns no stable ID).
- Key/token connects accept `{ secret, values? }`; OAuth 2 starts accept `application/x-www-form-urlencoded` or an empty body. Duplicate `content-type` headers return `415`.

### Errors

`errorResponse(error)` (exported for your own routes) maps `ProviderHttpError` to HTTP status: `rejected` → `401`, `rate_limited` → `429` (with `retry-after` when known), `not_found` → `404`, others → `502`. User-input `TypeError` codes (`connect_field_required`, `connect_field_invalid`, `value_undeclared`, `base_value_invalid`, `base_host_refused`, `header_value_invalid`, `param_missing`, `param_invalid`, `param_unknown`, `param_group_missing`) map to `400` (code only). Config bugs and storage/hook errors propagate to your server's `500` handler.

## Security model

- **CSRF & Origin:** `POST /connect/:id` and `DELETE /connections/:id` require an exact `Origin` match against `new URL(baseUrl).origin` before reading session or body.
- **State & PKCE:** OAuth 2 starts generate a 32-byte random state, seal `{ provider, ownerId, codeVerifier, values, reconnectId? }` in `keys` (`connect:<state>`, 10 min TTL), and keep `codeVerifier` strictly on the server.
- **Callback binding:** State is consumed once (`take`) before checking the state cookie (`__Host-integrations-connect`, `SameSite=Lax` or `SameSite=None; Secure` for `form_post`, non-prefixed on loopback HTTP) and cleared on every outcome. If a session is present on callback, it must match the initiating owner (`user_mismatch`).
- **Trusted URLs:** Redirect URI (`<baseUrl>/callback/<id>`) and `returnTo` come only from config.
- **Webhook dedupe:** Bodies (≤ 1 MiB) are verified raw before reading IDs (`webhook:claim:<sha256>` for 5 min, `webhook:done:<sha256>` for 7 days). Concurrent duplicates get `503 delivery_in_progress`; completed duplicates get `200` without calling `onDelivery`.

## User-supplied vs. app-pinned values

Use `GET P/providers` to inspect start form fields (such as Shopify's `shop`). Pin a value in `oauth.<id>.values` instead of asking the user when:
- The host is user-typed (`http.host: '*'`, required if there is no default).
- The field has `app: true` (tied to your OAuth app registration).
- Your OAuth app serves only one organization (for example one Okta org or Zendesk subdomain).

## `onDelivery`

`onDelivery({ entry, request, events, connection })` receives `{ method, url, headers, rawBody }` and `events: [{ id, duplicate }]` in provider order. `connection` is `{ id, tenantId, ownerId }` for a delivery to [a connection's own address](#a-webhook-address-for-each-connection), and `null` for one to the shared address. Skip events with `duplicate: true` and use `id` as your write idempotency key (keep work within provider timeout and the 5-minute claim lease; events without an ID remain eligible on every delivery).

- **Failures:** If `onDelivery` throws, claims are released and the error rethrows — return `5xx` so the provider retries.
- **Sync:** Give the delivery to [`syncWorker`'s `onDelivery`](sync.md#follow-a-providers-webhooks-ondelivery) and the records it is about are read within seconds.
- **Deauthorization:** Configured deauthorization webhooks (such as Zoom `app_deauthorized`) require `connections.withAccount` and atomic deletion guards ([`vault`](vault.md)). Matching OAuth 2 connections are removed across owners before calling `onDelivery`, emitting `connection.disconnected`, using the signed `deauthorization_time` (or first-receipt cutoff if absent) so newer reconnects survive.

## A webhook address for each connection

With many providers each customer has a webhook of their own, and can read the secret it signs with in their account. Use one secret for all of them, and any customer can sign a delivery that says it is about another. So give each connection its own address and secret:

```ts
const hook = await app.webhook(connectionId, owner); // null if missing or not theirs
// { url: 'https://app.example.com/api/integrations/webhooks/typeform/0b6c…', secret: 'nJx…' }
await createWebhookAtTheProvider(hook.url, hook.secret); // yours, or the customer enters both in their account
```

- **The secret** is made on the first call, in the form this provider's signature takes, and is the same on every later one. It is kept sealed with the connection, survives a new sign-in, and goes with the connection.
- **A provider that makes the secret itself** tells it once, when the webhook is created. Keep it with `app.webhook(connectionId, owner, { secret })`. Where only the provider has the key it signs with, give its public key in the same way: without one the call throws `webhook_secret_required`.
- **To change it,** pass `secret: [theNewOne, theOldOne]`, which lets both in, and later the new one alone.
- **What is signed with it** is let in at this address and no other, and the other way round: the shared secret of `webhooks.secrets` is not let in here. In `onDelivery`, go by `connection`, and never by the account the body names, which the customer can write there.
- **A notice that access was taken away** removes this connection only.
- **The [sync worker](sync.md#follow-a-providers-webhooks-ondelivery)** reads what changed for this connection only, also for a provider whose webhooks it cannot read.
- **It needs** [`postgres-011.sql`](postgres.md#migrations), or `connections.webhook` in [your own store](#your-own-store) (`store_webhook_missing`), an entry that declares `webhook`, and `webhooks.onDelivery` (`webhook_unknown`).

The address is no secret, and answers `404 webhook_unknown` until `app.webhook` was called for the connection.

## `open`, `disconnect` & lifecycle helpers

- **`open(entry, connectionId, owner, options?)`** — Returns a typed client narrowed to the connection's sign-in kind, or `null` if missing, another user's, or another provider's. Missing or blank stored key or token fields throw `SecretUnavailable`. Call once per request or job. `options.minIntervalMs` overrides the entry's `http.minIntervalMs` for that client. When the interval is above 0 and your `keys` store has `pace`, every client opened for one connection shares that interval across processes (key `pace:<provider>:<connectionId>`); without `pace`, each client keeps its own local clock. Token exchanges are cached per connection version (256 entries for 5 minutes). OAuth 2 refresh uses `lockFrom(keys)` with CAS saves; definitive `GrantRevoked` or rejected token exchange marks the version `needs_reauth`. When a call with an API key gets a `401`, the entry's `identify` request is sent once more; if that is refused too, the version is marked `needs_reauth` with `rejected`. A key stays `active` when only one endpoint refuses it, when the check cannot be reached, or when the entry has no `identify` request. Pass the client to [`slackClient`](slack.md) or [`graphMailbox`](microsoft.md) for specialist methods. `retry: { limit, maxWaitMs }` sets [how often its calls are sent again](client.md#retries-of-your-own). `purpose: 'sync'` has [`onCall`](opentelemetry.md#without-opentelemetry-oncall) told that the calls are for a sync of your own, and `actor: 'user:42'` who makes them, for an [audit trail](audit.md).
- **`disconnect(connectionId, owner, { actor? })`** — Returns `true` once removed and `false` if this owner has no such connection. If a token refresh or a reconnect saved a new grant meanwhile, it throws `ConnectionChanged` ([`errors`](errors.md); `409 connection_changed` on the HTTP route): the account is still connected, so call it again. It throws `SecretUnavailable` when the store has the connection but not its secret. OAuth 2 revoke is best-effort (10s, no retries) and errors go to `onRevokeFailed`. `actor` is who removes it, for `onEvent`.
- **`markNeedsReauth(connectionId, owner, reason?, options?)`** — Marks a connection `needs_reauth` (`'grant_revoked' | 'rejected' | 'reauth_required'`, optional `{ expectedVersion }`).
- **`allConnections()`** — Goes through [everyone's connections](#every-customers-connections), for a job or a page of your own team.
- **`keepAlive({ onError, … })`** — Renews the sign-ins nobody used lately and asks whether each key is still accepted: [once a day](#every-customers-connections).
- **`pruneKeys()`** — Deletes expired rows from `keys` when supported (such as `postgresKeys`).
- **`rewrapTenantKey(tenantId)` / `rewrapAllTenantKeys()`** — Re-wraps tenant DEKs under `keySource.current` for zero-downtime KEK rotation.
- **`rotateTenantKeys({ onError, maxAgeMs?, until? })`** — Gives each tenant whose key has grown old a new one and seals its secrets with it: [once a day](vault.md#change-the-tenants-keys).
- **Reconnecting:** With a stable account ID, matching `(owner, provider, kind, accountId, values)` reuses the connection and resets its status to `active`. To target an OAuth 2 row, use `POST P/connect/:id?reconnect=<connectionId>`. Its values and any existing account ID must match.

## Every customer's connections

Providers end a sign-in that nobody uses: after 60 days at Xero, 90 at Microsoft, half a year at Google. A customer who connected in spring and runs a report in autumn then has to sign in again. A job that runs once a day prevents it, and finds the keys a customer has withdrawn before anybody needs them:

```ts
const kept = await app.keepAlive({ onError: (error, { id, provider }) => { report(error, { id, provider }); } });
log.info(kept); // { renewed: 41, accepted: 180, ended: 2, failed: 0, skipped: 903, done: true, next: null }
```

- **OAuth 2:** a sign-in that was not renewed for a week is renewed, whether its token has run out or not. `idleMs` is that week, in milliseconds. One the provider gave nothing to renew with is left alone.
- **Keys:** each is sent with the entry's `identify` request, as when it was entered. One that is refused is marked `needs_reauth` with `rejected`. An entry with no such request has nothing to ask.
- **Key and secret** (`token`): a token is asked for with them, and a refusal marks the connection in the same way.
- **What has ended** shows as `connection.needs_reauth` in `onEvent` and in the [list of problems](problems.md), for the customer to connect again. A connection that already waits for that is asked nothing.
- **A provider that is down** ends nothing. `onError` is told of each connection that could not be looked at, and the next day's run tries again.
- **`until`**, a time in milliseconds since 1970, stops a run that must end, as in a serverless function. `done` is then `false`: give `next` as `after` to the next call, also when it is `null`.
- **`concurrency`** is how many connections are looked at together, 4 unless you say. Two runs at once do no harm: a sign-in is renewed by one of them.

To go through them yourself, as for a list in your own admin pages:

```ts
for await (const { id, tenantId, provider, status } of app.allConnections()) { // or { tenantId } for one customer's
  if (status === 'needs_reauth') console.log(tenantId, provider, id);
}
```

It answers every customer's connections, never their secrets, so check who is asking before you show them. Both need `all` in [your own store](#your-own-store), which `postgresStore` has, and throw `store_all_missing` without it.

## The Node bridge

To mount `app.handler` on plain `node:http`, copy `bridge()` from [`examples/reference-app/app.ts`](../../examples/reference-app/app.ts) (see [examples/reference-app](../../examples/reference-app/README.md)):

```ts
import { createServer } from 'node:http';
import { bridge } from './examples/reference-app/app.js';

createServer(bridge('https://app.example.com', app.handler, report)).listen(3000);
```

## Your own store

Use [`postgresStore` / `postgresKeys`](postgres.md), [`redisKeys`](redis.md), or [`memoryStore` / `memoryKeys`](testing.md). For another database, implement `ConnectionStore` ([`vault`](vault.md)) and `Keys` ([`credentials`](credentials.md)) and verify with `checkConnectionStore` and `checkKeys` ([`testing`](testing.md)).

## Known limits

- One state cookie per handler (starting a second connect in another tab overwrites the first).
- One sign-in kind and one OAuth client per configured entry ID.
- Reconnect keeps the connection's original account name.
- Shipped durable adapters: Postgres (connections + keys) and Redis (keys).
