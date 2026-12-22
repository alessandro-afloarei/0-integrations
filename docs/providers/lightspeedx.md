# Lightspeed Retail (X-Series)

Generated from [`src/catalogue/lightspeedx.ts`](../../src/catalogue/lightspeedx.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://x-series-api.lightspeedhq.com/docs/authorization>
- Import: `import { lightspeedx } from '0-integrations/catalogue/lightspeedx'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{domainPrefix}.retail.lightspeed.app/api/2026-10`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.lightspeedx` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://secure.retail.lightspeed.app/connect`; the code is exchanged at `https://{domainPrefix}.retail.lightspeed.app/api/1.0/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `domainPrefix` | Store domain prefix | the user | The domain prefix of your store: mystore in mystore.retail.lightspeed.app. |

Before consenting, the user reads: “Sign in to the store whose domain prefix you typed, as a user with the admin role. The grant only reads: products (with their types, images, brands and tags, not their costs), every sale and payment, customers and customer groups (each customer's name, email, phones, addresses, date of birth, gender, tax ID and notes), outlets, the store's whole account configuration and its payment types (not the internal ones).”

- Redirect URI: `<baseUrl>/callback/lightspeedx`.
- Scopes: `products:read`, `sales:read`, `customers:read`, `outlets:read`, `retailer:read`, `payment_types:read`.
- Refresh: `https://{domainPrefix}.retail.lightspeed.app/api/1.0/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /products` · [docs](<https://x-series-api.lightspeedhq.com/reference/listproducts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `integer` | no | The maximum number of items to be returned in the response. |

Yields `{ id: string; variant_name: string; sku: string; family_id: string; prices: { price_excluding_tax: string; price_including_tax?: string }; created_at: string; updated_at: string; deleted_at?: string }`.

Paged (`last`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://x-series-api.lightspeedhq.com/reference/getproductbyid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; variant_name: string; sku: string; family_id: string; prices: { price_excluding_tax: string; price_including_tax?: string }; created_at: string; updated_at: string; deleted_at?: string } }`.

### `api.sales.list(…)`

`GET /sales` · [docs](<https://x-series-api.lightspeedhq.com/reference/listsales>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `integer` | no | The maximum number of items to be returned in the response. |

Yields `{ id: string; receipt_number?: string; state?: string; customer_id?: string; date?: string; totals?: { price?: number; price_incl_tax?: number; tax?: number }; line_items?: { id?: string; product?: { id?: string; name?: string; sku?: string }; quantity?: number }[]; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.sales.get(…)`

`GET /sales/{id}` · [docs](<https://x-series-api.lightspeedhq.com/reference/getsalebyid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; receipt_number?: string; state?: string; customer_id?: string; date?: string; totals?: { price?: number; price_incl_tax?: number; tax?: number }; line_items?: { id?: string; product?: { id?: string; name?: string; sku?: string }; quantity?: number }[]; updated_at?: string } }`.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://x-series-api.lightspeedhq.com/reference/listcustomers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `integer` | no | The maximum number of items to be returned in the response. |

Yields `{ id: string; first_name?: string; last_name?: string; email?: string; phone?: string; mobile?: string; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://x-series-api.lightspeedhq.com/reference/getcustomerbyid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; first_name?: string; last_name?: string; email?: string; phone?: string; mobile?: string; created_at?: string; updated_at?: string } }`.

### `api.outlets.list(…)`

`GET /outlets` · [docs](<https://x-series-api.lightspeedhq.com/reference/listoutlets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `integer` | no | The maximum number of items to be returned in the response. |

Yields `{ id: string; name: string; currency: string; display_prices: string; time_zone?: string; deleted_at?: string }`.

Paged (`cursor`), read with `for await`.
