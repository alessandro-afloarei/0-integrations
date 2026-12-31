# `catalogue`

Every provider is a plain-data entry exported at `0-integrations/catalogue/<id>` (with `<id>` as the export name). `0-integrations/catalogue` exports `defineProvider`, `signInWith`, `withScopes`, and entry types; `0-integrations/catalogue.json` lists every entry and its `tier`.

```ts
import { defineProvider } from '0-integrations/catalogue';

export const attio = defineProvider({
  id: 'attio', name: 'Attio', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [
    { kind: 'oauth2', authorizeUrl: 'https://app.attio.com/authorize', tokenUrl: 'https://app.attio.com/oauth/token',
      authorizeParams: { response_type: 'code' } },
    { kind: 'key' },
  ],
  scopes: { default: [] },
  revoke: { url: 'https://app.attio.com/oauth/revoke', token: ['access'] },
  http: { baseUrl: 'https://api.attio.com/v2', retry: {} },
  identify: { request: { path: '/self' }, id: 'workspace_id', name: 'workspace_name',
    rejectWhen: [{ path: 'active', equals: false, detail: 'token_inactive' }, { status: 400 }] },
});
```

Only `id`, `name`, `auth`, and `http.baseUrl` are required. State only what differs from defaults.

## Entry fields

| Field | Purpose |
|---|---|
| `docs` | Official `https://` docs URL backing the entry (required for repo entries). |
| `categories` | 1–2 categories from the closed list (`crm`, `tasks`, `chat`, `mail`, etc.), primary first. |
| `fields` | Form fields (`{ name, title, secret?, default?, choices?, optional?, app?, help? }`). Key/token entries have one secret field. |
| `auth` | Ordered sign-in modes (`oauth2`, `key`, `token`). First is the default; narrow later modes with `signInWith(entry, kind)` ([`connect`](connect.md#an-entry-with-two-sign-ins)). Later modes may override `fields`, `http.{baseUrl,host}`, `identify`, and `save`. OAuth 2 can set `grantedScopes: 'scopes'` ([`oauth`](oauth.md#key-behaviors)). |
| `scopes` | `{ default, sets?, optional?, requireGranted? }` for OAuth 2. Merge optional named sets with `withScopes(entry, ['tickets'])`. A set in `optional` is asked for as `optional_scope`: the provider leaves out what an account has no access to, where a scope in `scope` would stop the sign-in. |
| `identify` | Request + paths for account `id` and `name`, plus `rejectWhen` rules. `identify.request` runs when a lookup needs the answer, when both `id` and `name` are omitted, or when the entry uses callback values. |
| `save` | Primitive values (never objects/arrays) kept on the connection from token answers, identify answers, or callbacks (including dynamic hosts; see [`connect`](connect.md#oauth-2-on-the-host-its-token-answer-names)). |
| `revoke` | RFC 7009 `{ url, token }`, API `{ request }`, or client-authenticated `{ client }` revoke, plus `goneErrors`. |
| `http` | `baseUrl`, `host` allowlist (`*.domain`, list, or `'*'` via [`guardedFetch`](client.md#the-address-guard)), `bases`, `headers`, `timeoutMs` (30s default), `minIntervalMs`, `retry`, `rateLimit`, `xml`. |
| `errors` | Provider error `detail` path, revoked-grant codes, and status/body mapping rules. |
| `webhook` | Signature scheme (`hmac`, `ed25519`, `publicKey`, `jwt`, `standard`, `token`, `basic`), `deliveryId`, `challenge`, and `deauthorize` ([`webhooks`](webhooks.md), [`handler`](handler.md#ondelivery)). |
| `paging` | Named paging shapes: `cursor`, `page`, `offset`, `last`, `linkHeader`, `nextUrl` (in query, JSON body path, or GraphQL variables). |
| `operations` | Typed reads/writes called via [`client`](client.md) (`params`, `anyOf`, `result`, `paging`, `records`, `since`, `notFound`, `noContent`, `multipart`, `whole`). |

## Paths, templates, and rules

- **Paths** are dot-separated (`data.user.id`), matching the remaining string as a literal key first (so `@odata.nextLink` works).
- **Templates** use `{name}` placeholders (for example `https://{host}/api/v4` or `Bot {token}`).
- Every repo entry is currently `declared`; see [providers](../providers.md), [roadmap](../../ROADMAP.md#tiers), and [`docs/entry-rules.md`](../entry-rules.md).
