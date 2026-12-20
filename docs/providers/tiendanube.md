# Tiendanube

Generated from [`src/catalogue/tiendanube.ts`](../../src/catalogue/tiendanube.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://nuvemshop.dev/en-US/api/authentication>
- Import: `import { tiendanube } from '0-integrations/catalogue/tiendanube'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.tiendanube.com/2026-11/{userId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.tiendanube` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://www.tiendanube.com/apps/{clientId}/authorize`; the code is exchanged at `https://www.tiendanube.com/apps/authorize/token`; the access token is sent as a Bearer token in `authorization`.

- `{userId}`: kept at sign-in from the token answer's `user_id`, else the token answer's `store_id`.

Before consenting, the user reads: “The store owner approves the scopes the app set in Tiendanube's Partners Portal: read\_products, read\_orders and read\_customers for these reads. Orders show buyers' names, emails, phones, identification numbers and addresses; customers their names, emails, phones, identification numbers and addresses. The token does not expire: a new connection of the same app to the store, or uninstalling the app, ends it. A public app is listed after Tiendanube's homologation.”

- Redirect URI: `<baseUrl>/callback/tiendanube`.
- Scopes: none.
- Refresh: `https://www.tiendanube.com/apps/authorize/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /products` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/product>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | How many records a page holds, 30 by default, at most 200. |

Yields `{ id: integer; brand?: string; published?: boolean; visibility?: string; requires_shipping?: boolean; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/product>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; brand?: string; published?: boolean; visibility?: string; requires_shipping?: boolean; created_at?: string; updated_at?: string }`.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `created_at_min` | query | `string` | no | Orders created after this ISO 8601 date. |
| `created_at_max` | query | `string` | no | Orders created before this ISO 8601 date. |
| `per_page` | query | `integer` | no | How many records a page holds, 30 by default, at most 200. |

Yields `{ id: integer; status?: string; payment_status?: string; total?: string; currency?: string; created_at?: string; updated_at?: string; customer?: { id?: integer } }`.

Paged (`linkHeader`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; status?: string; payment_status?: string; total?: string; currency?: string; created_at?: string; updated_at?: string; customer?: { id?: integer } }`.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | How many records a page holds, 30 by default, at most 200. |

Yields `{ id: integer; name?: string; email?: string; phone?: string; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; name?: string; email?: string; phone?: string; created_at?: string; updated_at?: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-linkedstore-hmac-sha256`.

Webhook endpoint: `<baseUrl>/webhooks/tiendanube`.
