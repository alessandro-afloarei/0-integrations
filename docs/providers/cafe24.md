# Cafe24

Generated from [`src/catalogue/cafe24.ts`](../../src/catalogue/cafe24.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://apidocs.cafe24.com/en/docs/guide/oauth2-authentication>
- Import: `import { cafe24 } from '0-integrations/catalogue/cafe24'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{mallId}.cafe24api.com/api/v2/admin`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.cafe24` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{mallId}.cafe24api.com/api/v2/oauth/authorize`; the code is exchanged at `https://{mallId}.cafe24api.com/api/v2/oauth/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `mallId` | Mall ID | the user | Your Cafe24 shopping mall ID: yourmall for yourmall.cafe24api.com. |

Before consenting, the user reads: “Cafe24 reviews an app before more than five malls can install it. The grant reads the mall's store settings, its products, its orders, and its customers' personal information: names, emails, phones, addresses, birthdays, refund bank accounts and more.”

- Redirect URI: `<baseUrl>/callback/cafe24`.
- Scopes: `mall.read_store`, `mall.read_product`, `mall.read_order`, `mall.read_privacy`.
- Refresh: `https://{mallId}.cafe24api.com/api/v2/oauth/token`.
- Revoke: client-authenticated `POST https://{mallId}.cafe24api.com/api/v2/oauth/revoke` with access token (`{clientId}` is the OAuth client id).

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /products` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, at most 100. |

Yields `{ product_no: integer; product_code?: string; product_name?: string; display?: string; selling?: string; created_date?: string; updated_date?: string }`.

Paged (`offset`), read with `for await`.

### `api.products.get(…)`

`GET /products/{product_no}` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-products-by-product-no>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `product_no` | path | `integer` | yes |

Returns `{ product: { product_no: integer; product_code?: string; product_name?: string; display?: string; selling?: string; created_date?: string; updated_date?: string } }`.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, at most 1,000. |

Yields `{ order_id: string; currency?: string; order_date?: string; payment_date?: string; paid?: string; canceled?: string; member_id?: string }`.

Paged (`offset`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{order_id}` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-orders-by-order-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `order_id` | path | `string` | yes |

Returns `{ order: { order_id: string; currency?: string; order_date?: string; payment_date?: string; paid?: string; canceled?: string; member_id?: string } }`.

### `api.customers.list(…)`

`GET /customersprivacy` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-customersprivacy>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, at most 1,000. |

Yields `{ member_id: string; name?: string; email?: string; cellphone?: string; phone?: string; address1?: string; zipcode?: string; created_date?: string }`.

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customersprivacy/{member_id}` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-customersprivacy-by-member-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `member_id` | path | `string` | yes |

Returns `{ customersprivacy: { member_id: string; name?: string; email?: string; cellphone?: string; phone?: string; address1?: string; zipcode?: string; created_date?: string } }`.
