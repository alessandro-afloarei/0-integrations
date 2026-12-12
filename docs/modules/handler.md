# `handler`

`integrations(config)` from `0-integrations/handler` gives you one Web `Request -> Response` handler for sign-in (OAuth 2, API key, token), webhooks, and connection management, plus `open` and `disconnect` for your server code. Runs on Node 22+.

## Quickstart

```ts
import postgres from 'postgres'; // or pg: one line either way
import { linear } from '0-integrations/catalogue/linear';
import { integrations } from '0-integrations/handler';
import { postgresKeys, postgresStore, type Query } from '0-integrations/postgres';
import { keySource } from '0-integrations/vault';

const sql = postgres(env.DATABASE_URL);
const query: Query = (text, params) => sql.unsafe(text, params);

export const app = integrations({
  entries: [linear],
  baseUrl: 'https://app.example.com/api/integrations', // where the handler is mounted
  store: postgresStore(query), // apply the three migrations in the Postgres guide first
  keys: postgresKeys(query),
  keySource: keySource({ 1: process.env.INTEGRATIONS_KEK_1 }), // openssl rand -base64 32
  oauth: { linear: { client: { clientId: env.LINEAR_CLIENT_ID, clientSecret: env.LINEAR_CLIENT_SECRET } } },
  user: request => session(request), // your session: { tenantId, ownerId }, or null
  returnTo: '/settings/integrations',
  onRevokeFailed: error => { report(error); },
});

// Next.js (Node runtime), app/api/integrations/[...all]/route.ts:
export const GET = app.handler, POST = app.handler, DELETE = app.handler;

// Open a typed client in your server code:
const api = await app.open(linear, connectionId, owner); // null if missing or not theirs
const issue = await api?.issues.get({ id: issueId });
```

1. Register `<baseUrl>/callback/<id>` as the OAuth app's redirect URI.
2. Start a connect with a `POST` form to `<baseUrl>/connect/<id>` (or mount [`react`](react.md) / [`screen`](screen.md)).
3. On completion, the user lands on `returnTo` with `?connected=<id>&provider=<entry>` or `?error=<code>&provider=<entry>`.

Works on any Node 22+ Web-Request framework (Next.js Node runtime, Hono on Node via `c.req.raw`). For plain `node:http`, use [The Node bridge](#the-node-bridge).

## The config

`integrations()` copies the config once at startup. Invalid options throw a `TypeError` whose message is the error code.

Pass the entries directly or keep their literal types with `as const`. TypeScript infers each OAuth client from
its entry. Public clients such as Firecrawl accept `{ clientId }`. Confidential clients such as Linear also require
`clientSecret`. For a separately typed config, use `IntegrationsConfig<typeof entries>`.

| Field | Type | Required | Purpose | Validation errors |
|---|---|---|---|---|
| `entries` | `readonly Entry[]` | Yes | Offered providers (uses first sign-in; pass `signInWith(entry, 'key')` to override). | `entry_duplicate`, `app_field_unplaced` |
| `baseUrl` | `string` | Yes | Mount origin + path (HTTPS, or HTTP on loopback; no trailing `/`, query, or fragment). | `base_url_invalid` |
| `store` | `ConnectionStore` | Yes | Stores connections and wrapped tenant keys ([your own store](#your-own-store)). | — |
| `keys` | `Keys` | Yes | Expiring keys for pending connects, webhook dedupe, and refresh locks. Webhooks with delivery IDs or deauthorization require `get`. | `keys_get_missing` |
| `keySource` | `KeySource` | Yes | Versioned 32-byte KEKs ([`vault`](vault.md)); must write format 2. | `key_format_unsupported` |
| `user` | `(req: Request) => Promise<Owner \| null>` | Yes | Returns `{ tenantId, ownerId }` or `null`. Called on every user route, never cached. | — |
| `returnTo` | `string` | Yes | Same-origin path starting with `/` (existing query kept except `connected`, `error`, `provider`, `field`). | `return_to_invalid` |
| `onRevokeFailed` | `(error: unknown) => void` | Yes | Called when best-effort revoke fails during cleanup or `disconnect`. | — |
| `onEvent` | `(event: IntegrationEvent) => void \| Promise<void>` | No | Structured lifecycle observer (`connection.*`, `token.*`, `webhook.*`, `revoke.failed`) emitting allowlisted error codes only (never raw errors or secrets); sync throws and async rejections are isolated. | — |
| `oauth` | `Record<id, { client, values? }>` | Per OAuth 2 entry | OAuth client credentials and app-pinned plain values. | `oauth_client_missing`, `oauth_value_missing` |
| `appKeys` | `Record<id, string>` | If entry uses `{appKey}` | App-level API key issued by the provider. | — |
| `webhooks` | `{ secrets, onDelivery }` | No | Per-entry webhook secrets (`string` or `readonly string[]` for rotation) and delivery callback. | — |
| `fetch` | `typeof fetch` | No | Tests only. Defaults to the engine's guarded fetch for user-typed hosts. | — |

## Routes

`P` is the path portion of `baseUrl`. Every response sets `cache-control: no-store`. Error bodies are `{ "error": "<code>" }` (plus `"field"` on form-field connect errors). Unknown routes return `404 route_unknown`.

| Route | Auth / Checks | Responses |
|---|---|---|
| `GET P/providers` | Session | `200 [{ id, name, categories, kind, fields, help? }]`; `401 unauthenticated` |
| `POST P/connect/:id` (OAuth 2) | Same `Origin`, session, form or empty body (≤ 2 KiB) | `303` to provider consent (sets state cookie); validation errors redirect `303` to `returnTo?error=...`; `403`, `401`, `404`, `413`, `415` |
| `POST P/connect/:id` (key/token) | Same `Origin`, session, `application/json` (≤ 1 MiB) | `201 { connection, account, unverified? }`, `400 { error, field? }`, `403`, `401`, `404`, `413`, `415` |
| `GET`/`POST P/callback/:id` | State cookie | `303` to `returnTo` with `connected` or `error` + `provider` (clears cookie); `404 provider_unknown` |
| `GET`/`POST P/webhooks/:id` | Signed delivery (≤ 1 MiB) | `200`, challenge answer, `401`, `404 webhook_unknown`, `413`, `503 delivery_in_progress` |
| `GET P/connections` | Session | `200 [{ id, provider, kind, account, unverified?, status, lastError, lastRefreshedAt }]` (oldest first), `401` |
| `DELETE P/connections/:id` | Same `Origin`, session | `204`, `404 connection_unknown`, `409 connection_changed`, `403`, `401` |

When a provider offers no key check, the response and list carry `unverified: true`. The key is saved and available to call. The flag describes sign-in and stays until the next checked sign-in. A provider can check a key without returning a stable account ID, so `account: null` alone says nothing about verification.

Key/token connects accept `{ secret: { ... }, values?: { ... } }`. OAuth 2 starts accept `application/x-www-form-urlencoded` (or empty body). Duplicate `content-type` headers return `415`.

### Errors

`errorResponse(error)` (also exported for your own routes) maps `ProviderHttpError` to HTTP status codes: `rejected` → `401`, `rate_limited` → `429` (with `retry-after`), `not_found` → `404`, others → `502`.

User-input `TypeError` codes map to `400` (code only, never details):

| Code | Cause |
|---|---|
| `connect_field_required` | Required connect field is blank (`field` included on connect routes). |
| `connect_field_invalid` | Wrong type, invalid choice, duplicate field, or control/replacement character (`field` included on connect routes). |
| `value_undeclared` | Submitted field name is not declared for the user. |
| `base_value_invalid` | Invalid host or path segment (bad port, `/` in segment). |
| `base_host_refused` | Host not allowed by the entry's pattern. |
| `header_value_invalid` | Plain value contains characters invalid in an HTTP header. |
| `param_missing` / `param_invalid` / `param_group_missing` | Missing or invalid operation argument. |

Config bugs (`oauth_client_missing`, `provider_unknown`, etc.) and storage/hook errors are thrown as-is for your server's 500 handler — never disguised as user errors.

## Security model

- **CSRF & Origin:** `POST /connect/:id` and `DELETE /connections/:id` require an exact `Origin` match against `new URL(baseUrl).origin` (origin only, without the mount path) before reading session or body.
- **State & PKCE:** OAuth 2 starts generate a 32-byte random state, seal `{ entry, owner, codeVerifier, values }` with the vault in `keys` (`connect:<state>`, 10 min TTL), and keep `codeVerifier` strictly on the server.
- **Callback binding:** State is consumed once (`take`) before exchanging the code. State cookie is `__Host-integrations-connect` (`Secure; HttpOnly; Path=/; SameSite=Lax`, or `SameSite=None; Secure` for `form_post` callbacks like ShipBob; non-prefixed on loopback HTTP) and cleared on every outcome. If a session is present on callback, it must match the initiating owner (else `user_mismatch`).
- **Trusted URLs:** Redirect URI (`<baseUrl>/callback/<id>`) and `returnTo` come only from config.
- **Webhook dedupe:** Bodies (≤ 1 MiB) are verified raw before reading IDs. Each ID uses two keys (`webhook:claim:<sha256>` for 5 min, `webhook:done:<sha256>` for 7 days). Concurrent duplicates get `503 delivery_in_progress`; completed duplicates get `200` without calling `onDelivery`.

## Values a person gives

Use `GET P/providers` to find the start form fields each configured provider needs. For example, after adding
`shopify` to `entries` and configuring `oauth.shopify`, collect the shop name without `.myshopify.com`.

```html
<form method="post" action="/api/integrations/connect/shopify">
  <input name="shop" required> <button>Connect Shopify</button>
</form>
```

**Pin in `oauth.<id>.values` instead of asking the user when:**
- The host is user-typed whole (`http.host: '*'`, e.g. GitLab, Mattermost, Pydio Cells) — required by config if there is no default.
- The field is marked `app: true` (data center or sandbox tied to your OAuth app registration).
- Your OAuth app only serves one organization (e.g. one Okta org or Zendesk subdomain).

## `onDelivery`

`onDelivery({ entry, request, events })` receives a verified webhook delivery with `{ method, url, headers, rawBody }` and `events: [{ id, duplicate }]`. Skip events with `duplicate: true`.

- Use the delivery ID as an idempotency key in your own writes. A worker can stop after writing an effect and before saving a completion marker. Keep `onDelivery` within the provider timeout and five-minute claim lease. Slack Events API callbacks use `event_id`. An event without an ID remains eligible on every delivery.
- For a batch, the callback sees the provider's order. Repetitions of an ID within that batch are duplicates. A retry reads completed IDs without deleting them or extending their seven-day expiry.
- **Failures:** If `onDelivery` throws, claims are released and the error rethrows. Always return a **5xx** on uncaught handler errors so the provider retries instead of dropping the delivery.
- Zoom's `app_deauthorized` removes OAuth 2 authorizations for the affected account across owners before calling `onDelivery`. It uses the signed `payload.deauthorization_time` when present, capped at receipt time. A malformed timestamp stops cleanup. If the timestamp is absent, only authorizations created after first receipt are protected. Retried cleanup reuses that cutoff. Successful cleanup is tracked separately so a failed callback can retry without a new account lookup. Each removal emits `connection.disconnected`.
- A configured deauthorization webhook requires `connections.withAccount` and [atomic deletion guards](vault.md). A missing lookup throws `store_account_lookup_missing: <id>`. Let storage failures reach your HTTP error handler as 5xx responses.

## `open`, `disconnect` & lifecycle helpers

- **`open(entry, connectionId, owner)`** — Returns a typed client narrowed to the connection's sign-in kind, or `null` if missing, another user's, or another provider's. Throws `provider_unknown` / `sign_in_unknown` on config mismatch.
  - **Call once per request or job.** Each `open` reads the connection afresh. A worker reuses token sources for the same connection version, up to 256 entries for five minutes. Already opened clients can outlive a disconnect on another worker.
  - [OAuth 2 refresh](credentials.md) uses `lockFrom(keys)` with compare-and-swap saves. A definitive `GrantRevoked` during refresh or an API call, or a rejected token exchange, marks the matching version `needs_reauth` and emits `connection.needs_reauth`. Rate limits and missing scopes alone do not mark a grant revoked.
  - Pass an opened client to [`slackClient`](slack.md) or [`graphMailbox`](microsoft.md) to use the provider's specialist methods with the same grant.
- **`disconnect(connectionId, owner)`** returns `false` if the row is gone, belongs to another user, or its credentials changed during disconnect. The HTTP route reports the last case as `409 connection_changed`. Reload before deciding whether to disconnect again. OAuth 2 revocation is best effort (10 seconds, no retries). Local removal checks the version after revocation. The handler reports revoke errors through `onRevokeFailed`. Providers marked `reusesGrant`, such as HubSpot, can revoke a shared grant for that account.
- **`markNeedsReauth(connectionId, owner, reason?, options?)`** — Marks an owned connection `needs_reauth` using an allowlisted reason (`'grant_revoked' | 'rejected' | 'reauth_required'`, with optional `{ expectedVersion }` CAS guard).
- **`pruneKeys()`** — Deletes expired rows from `keys` when supported (such as `postgresKeys`) and returns the deleted count.
- **`rewrapTenantKey(tenantId)` / `rewrapAllTenantKeys()`** — Re-wraps tenant DEKs under `keySource.current` for zero-downtime KEK rotation (`rewrapAllTenantKeys` retries stale CAS misses and returns `{ rotated, skipped, conflicts }`).
- **Reconnecting:** Reconnecting the same `(owner, provider, sign-in kind, account ID, plain values)` — or targeting an OAuth 2 row via `POST P/connect/:id?reconnect=<connectionId>` — keeps the same `connectionId`, replaces its secret, and clears `needs_reauth` back to `active`.

## The Node bridge

Mount the Web handler on plain `node:http` with `createServer(bridge('https://app.example.com', app.handler, report))`:

```ts
import type { IncomingMessage, ServerResponse } from 'node:http';
import { pipeline, Readable } from 'node:stream';
import type { ReadableStream as WebStream } from 'node:stream/web';

type Listener = (req: IncomingMessage, res: ServerResponse) => void;

/** A Web handler as a Node request listener. The URL is the app's own origin with the request's path, never its `Host`,
 * and a target that would read as another authority (`//host`) is refused, 400; the body goes on as the stream it is, so
 * a webhook's bytes arrive as sent; the answer streams back, and a body left unread closes the connection, so an upload
 * past a cap stops. A thrown error goes to `onError`, the answer a bare 500. */
export function bridge(origin: string, handle: (request: Request) => Promise<Response>, onError: (error: unknown) => void): Listener {
  return (req, res) => void (async () => {
    if (/^[/\\]{2}/u.test(req.url ?? '')) { res.writeHead(400, { connection: 'close' }).end(); return; }
    const { pathname, search } = new URL(req.url ?? '/', origin); // an absolute target keeps its path alone
    const headers = Object.entries({ ...req.headers, 'content-type': req.headersDistinct['content-type']?.join(', ') }).flatMap(([name, value]) => (value === undefined ? [] : [[name, String(value)] as [string, string]]));
    const body = req.method === 'GET' || req.method === 'HEAD' ? null : Readable.toWeb(req) as ReadableStream<Uint8Array>;
    const response = await handle(new Request(origin + pathname + search, { method: req.method ?? 'GET', headers, body, duplex: 'half' }));
    res.writeHead(response.status, [...response.headers, ...req.complete ? [] : [['connection', 'close']]].flat());
    if (response.body === null) res.end();
    else pipeline(Readable.fromWeb(response.body as WebStream<Uint8Array>), res, error => { if (error) res.destroy(error); });
  })().catch((error: unknown) => {
    onError(error);
    if (res.headersSent) res.destroy();
    else res.writeHead(500, { connection: 'close' }).end();
  });
}
```

See [examples/reference-app](../../examples/reference-app) for a complete runnable example.

## Your own store

Use [`postgresStore` / `postgresKeys`](postgres.md), [`redisKeys`](redis.md), or [`memoryStore` / `memoryKeys`](testing.md) for tests. For any other database, implement `ConnectionStore` ([`vault`](vault.md)) and `Keys` ([`credentials`](credentials.md)) and verify them with `checkConnectionStore` and `checkKeys` ([`testing`](testing.md)).

## Known limits

- One state cookie per handler (starting a second connect in another tab overwrites the first).
- One sign-in kind and one OAuth client per configured entry ID.
- Reconnect keeps the connection's original account name.
- Shipped durable adapters: Postgres (connections + keys) and Redis (keys).
