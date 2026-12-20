# Yotpo

Generated from [`src/catalogue/yotpo.ts`](../../src/catalogue/yotpo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.yotpo.com/reference/yotpo-authentication>
- Import: `import { yotpo } from '0-integrations/catalogue/yotpo'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.yotpo.com/core/v3/stores/{storeId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://api.yotpo.com/core/v3/stores/{storeId}/access_tokens` for a short-lived token, sent in the `x-yotpo-token` header and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `storeId` | Store ID | the user | Your Yotpo Store ID (formerly called the app key): every API path names it. |
| `apiSecret` | API secret | the user, secret | For your own Yotpo store: Yotpo says this token integrates one merchant's store, and an app that many merchants install uses its app partners OAuth 2.0 instead, which this connection does not offer (Yotpo admits partners after a qualification, and their apps are installed through Yotpo). Only a Yotpo account admin can see the API secret: a teammate with staff permissions cannot connect. No Yotpo page offers a read-only secret: the token reaches the whole store on api.yotpo.com, so it can also create and update orders, fulfillments, products, collections and customers (an order with a successful fulfillment can send its customer a review request email), send the store's events with shopper data to any address through webhook subscriptions, move customers between VIP tiers, and delete or anonymize a shopper's data. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /products` · [docs](<https://docs.yotpo.com/reference/retrieve-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Results a page, from 1 to 100; 100 by default. |
| `external_ids` | query, first page only | `string` | no | Up to 100 of your store's product ids, comma-separated; not with `limit`, and the answer is one page. |

Yields `{ yotpo_id: integer; external_id?: string; name?: string; status?: string; url?: string; price?: number; currency?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.products.get(…)`

`GET /products/{yotpo_product_id}` · [docs](<https://docs.yotpo.com/reference/retrieve-product-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `yotpo_product_id` | path | `integer` | yes |

Returns `{ product: { yotpo_id: integer; external_id?: string; name?: string; status?: string; url?: string; price?: number; currency?: string; updated_at?: string } }` (or `null` on 404).

### `api.orders.list(…)`

`GET /orders` · [docs](<https://docs.yotpo.com/reference/retrieve-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Results a page, from 1 to 100; 100 by default. |
| `external_ids` | query, first page only | `string` | no | Up to 100 of your store's order ids, comma-separated without spaces; not with `limit`. |
| `order_date_min` | query | `string` | no | Orders created on or after this time, a full ISO 8601 date and time (2024-01-01T00:00:00Z); a date alone is refused. |
| `order_date_max` | query | `string` | no | Orders created on or before this time, a full ISO 8601 date and time (2024-01-01T00:00:00Z); a date alone is refused. |

Yields `{ yotpo_id: integer; external_id?: string; order_date?: string; total_price?: number; currency?: string; payment_status?: string; customer?: { external_id?: string }; line_items?: { product_id?: integer; external_product_id?: string; quantity?: integer }[] }`.

Paged (`cursor`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{yotpo_order_id}` · [docs](<https://docs.yotpo.com/reference/retrieve-order-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `yotpo_order_id` | path | `string` | yes |

Returns `{ order: { yotpo_id: integer; external_id?: string; order_date?: string; total_price?: number; currency?: string; payment_status?: string; customer?: { external_id?: string }; line_items?: { product_id?: integer; external_product_id?: string; quantity?: integer }[] } }` (or `null` on 404).

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.yotpo.com/reference/retrieve-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Results a page, from 1 to 100; 100 by default. |
| `external_ids` | query, first page only | `string` | no | Up to 100 of your store's customer ids, comma-separated without spaces; not with `limit`. |
| `email` | query | `string` | no | The customer's email address. |
| `phone_number` | query | `string` | no | In E.164 form (+11231234567); customers may share one. |
| `updated_at_min` | query | `string` | no | Customers updated from this day, YYYY-MM-DD. |

Yields `{ external_id?: string; email?: string; phone_number?: string; first_name?: string; last_name?: string; account_created_at?: string; account_updated_at?: string }`.

Paged (`cursor`), read with `for await`.
