# Swell

Generated from [`src/catalogue/swell.ts`](../../src/catalogue/swell.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.swell.is/backend-api/authentication>
- Import: `import { swell } from '0-integrations/catalogue/swell'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.swell.store`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{storeId}` and password `{secretKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `storeId` | Store ID | the user | At the top of the API keys page (Developer \> API keys in the Swell dashboard). |
| `secretKey` | Secret key | the user, secret | A secret key from Developer \> API keys: sk\_live\_ for the live store, sk\_test\_ for its test environment. A secret key has no permissions to narrow: it reads and changes everything in the store. It can create payments, including on customers' saved cards, issue refunds, change and delete orders, customers, products and subscriptions, and send customers email notifications. Add a key for this app alone, so you can revoke it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /products` · [docs](<https://developers.swell.is/backend-api/products/list-all-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields `{ id: string; name: string; slug: string; active?: boolean; sku?: string; price?: number; date_created?: string; date_updated?: string }`.

Paged (`page`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://developers.swell.is/backend-api/products/retrieve-a-product>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name: string; slug: string; active?: boolean; sku?: string; price?: number; date_created?: string; date_updated?: string }`.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://developers.swell.is/backend-api/orders/list-all-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields `{ id: string; number?: string; account_id: string; status?: string; grand_total?: number; currency?: string; date_created?: string; date_updated?: string }`.

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://developers.swell.is/backend-api/orders/retrieve-an-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; number?: string; account_id: string; status?: string; grand_total?: number; currency?: string; date_created?: string; date_updated?: string }`.

### `api.customers.list(…)`

`GET /accounts` · [docs](<https://developers.swell.is/backend-api/accounts/list-all-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields `{ id: string; email: string; first_name?: string; last_name?: string; phone?: string; type?: string; date_created?: string; date_updated?: string }`.

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /accounts/{id}` · [docs](<https://developers.swell.is/backend-api/accounts/retrieve-an-account>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; email: string; first_name?: string; last_name?: string; phone?: string; type?: string; date_created?: string; date_updated?: string }`.

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://developers.swell.is/backend-api/subscriptions/list-all-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields `{ id: string; account_id?: string; product_id?: string; status?: string; grand_total?: number; currency?: string; date_period_end?: string; date_created?: string }`.

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://developers.swell.is/backend-api/subscriptions/retrieve-a-subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; account_id?: string; product_id?: string; status?: string; grand_total?: number; currency?: string; date_period_end?: string; date_created?: string }`.

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://developers.swell.is/backend-api/shipments/list-all-shipments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields `{ id: string; order_id: string; number?: string; carrier_name?: string; service_name?: string; tracking_code?: string; canceled?: boolean; date_created?: string }`.

Paged (`page`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{id}` · [docs](<https://developers.swell.is/backend-api/shipments/retrieve-a-shipment>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; order_id: string; number?: string; carrier_name?: string; service_name?: string; tracking_code?: string; canceled?: boolean; date_created?: string }`.

### `api.returns.list(…)`

`GET /returns` · [docs](<https://developers.swell.is/backend-api/returns/list-all-returns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields `{ id: string; order_id: string; number?: string; canceled?: boolean; received?: boolean; currency?: string; date_created?: string; date_updated?: string }`.

Paged (`page`), read with `for await`.

### `api.returns.get(…)`

`GET /returns/{id}` · [docs](<https://developers.swell.is/backend-api/returns/retrieve-a-return>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; order_id: string; number?: string; canceled?: boolean; received?: boolean; currency?: string; date_created?: string; date_updated?: string }`.
