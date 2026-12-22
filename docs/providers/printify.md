# Printify

Generated from [`src/catalogue/printify.ts`](../../src/catalogue/printify.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.printify.com/>
- Import: `import { printify } from '0-integrations/catalogue/printify'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.printify.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | Your own, or one a Printify merchant gives you: Printify's API terms let a merchant share it. Generate it under My Profile \> Connections with only the scopes shops.read, products.read and orders.read (it then reads the account's shops, products and orders, with each order's recipient name, email, phone and address). A token lasts a year. Not for a Printful Enterprise account: this connects to Printify. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.shops.list(…)`

`GET /shops.json` · [docs](<https://developers.printify.com/>)

Returns `{ id: integer; title?: string; sales_channel?: string }[]`.

### `api.products.list(…)`

`GET /shops/{shop_id}/products.json` · [docs](<https://developers.printify.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | `integer` | yes | A shop of the account, from `shops.list`. |
| `limit` | query | `integer` | no | Results a page, at most 50. |

Yields `{ id: string; title?: string; visible?: boolean; is_locked?: boolean; blueprint_id?: integer; print_provider_id?: integer; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.products.get(…)`

`GET /shops/{shop_id}/products/{product_id}.json` · [docs](<https://developers.printify.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | `integer` | yes | A shop of the account, from `shops.list`. |
| `product_id` | path | `string` | yes |  |

Returns `{ id: string; title?: string; visible?: boolean; is_locked?: boolean; blueprint_id?: integer; print_provider_id?: integer; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.orders.list(…)`

`GET /shops/{shop_id}/orders.json` · [docs](<https://developers.printify.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | `integer` | yes | A shop of the account, from `shops.list`. |
| `limit` | query | `integer` | no | Results a page, at most 50. |
| `status` | query | `string` | no | An order status (pending, on-hold, in-production, fulfilled, canceled…). |
| `sku` | query | `string` | no | Orders holding a product of this SKU. |

Yields `{ id: string; app_order_id?: string; status?: string; total_price?: integer; total_shipping?: integer; total_tax?: integer; created_at?: string; line_items?: { product_id?: string; variant_id?: integer; quantity?: integer }[] }`.

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /shops/{shop_id}/orders/{order_id}.json` · [docs](<https://developers.printify.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | `integer` | yes | A shop of the account, from `shops.list`. |
| `order_id` | path | `string` | yes |  |

Returns `{ id: string; app_order_id?: string; status?: string; total_price?: integer; total_shipping?: integer; total_tax?: integer; created_at?: string; line_items?: { product_id?: string; variant_id?: integer; quantity?: integer }[] }` (or `null` on 404).

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-pfy-signature` after `sha256=`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/printify`.
