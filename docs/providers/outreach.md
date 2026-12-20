# Outreach

Generated from [`src/catalogue/outreach.ts`](../../src/catalogue/outreach.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.outreach.io/api/getting-started>
- Import: `import { outreach } from '0-integrations/catalogue/outreach'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.outreach.io/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.outreach` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.outreach.io/oauth/authorize`; the code is exchanged at `https://api.outreach.io/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/outreach`.
- Scopes: `prospects.read`, `prospects.write`, `sequences.read`, `sequenceStates.write`.
- Refresh: `https://api.outreach.io/oauth/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.sequences.list(…)`

`GET /sequences` · [docs](<https://developers.outreach.io/api/reference/sequence/paths/~1sequences/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | yes | Records per page; it selects the cursor paging. |

Yields `{ id: integer; attributes?: { name?: string; enabled?: boolean; createdAt?: string; updatedAt?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.prospects.list(…)`

`GET /prospects` · [docs](<https://developers.outreach.io/api/reference/prospect/paths/~1prospects/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | yes | Records per page; it selects the cursor paging. |

Yields `{ id: integer; attributes?: { name?: string; emails?: string[]; title?: string; company?: string; createdAt?: string; updatedAt?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.prospects.get(…)`

`GET /prospects/{id}` · [docs](<https://developers.outreach.io/api/reference/prospect/paths/~1prospects~1%7Bid%7D/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ data: { id: integer; attributes?: { name?: string; emails?: string[]; title?: string; company?: string; createdAt?: string; updatedAt?: string } } }` (or `null` on 404).

### `api.prospects.create(…)`

`POST /prospects` · [docs](<https://developers.outreach.io/api/reference/prospect/paths/~1prospects/post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | `{ type: string; attributes?: { firstName?: string; lastName?: string; emails?: string[]; title?: string; company?: string } }` | yes | The resource object: `type` is `prospect`. |

Returns `{ data: { id: integer; attributes?: { name?: string; emails?: string[]; title?: string; company?: string; createdAt?: string; updatedAt?: string } } }`.

### `api.prospects.update(…)`

`PATCH /prospects/{id}` · [docs](<https://developers.outreach.io/api/reference/prospect/paths/~1prospects~1%7Bid%7D/patch>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes |  |
| `data` | body | `{ type: string; id: integer; attributes?: { firstName?: string; lastName?: string; emails?: string[]; title?: string; company?: string } }` | yes | The resource object: `type` is `prospect`, `id` the same as the path's. |

Returns `{ data: { id: integer; attributes?: { name?: string; emails?: string[]; title?: string; company?: string; createdAt?: string; updatedAt?: string } } }`.

### `api.sequenceStates.create(…)`

`POST /sequenceStates` · [docs](<https://developers.outreach.io/api/common-patterns#add-prospects-to-sequences>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | `{ type: string; relationships: { prospect: { data: { type: string; id: integer } }; sequence: { data: { type: string; id: integer } }; mailbox: { data: { type: string; id: integer } } } }` | yes | The resource object: `type` is `sequenceState`; each relationship's `data.type` is its name. |

Returns `{ data: { id: integer; attributes?: { state?: string; createdAt?: string; updatedAt?: string } } }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `outreach-webhook-signature`.

Webhook endpoint: `<baseUrl>/webhooks/outreach`.
