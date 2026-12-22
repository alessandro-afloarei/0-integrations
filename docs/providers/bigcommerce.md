# BigCommerce

Generated from [`src/catalogue/bigcommerce.ts`](../../src/catalogue/bigcommerce.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.bigcommerce.com/developer/docs/overview/api-fundamentals/api-accounts>
- Import: `import { bigcommerce } from '0-integrations/catalogue/bigcommerce'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.bigcommerce.com/stores/{storeHash}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-auth-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `storeHash` | Store hash | the user | The part after /stores/ in your API account's API path: abc123 for https://api.bigcommerce.com/stores/abc123/. |
| `accessToken` | Access token | the user, secret | Create a store-level API account under Settings, Store-level API accounts, with the read-only Products, Orders, Customers and Information \& Settings scopes; its scopes cannot be changed later. Every account also has the default scope, which reaches the store's webhooks and has no read-only form, and Metafields Access, standard by default, which creates and manages the account's own metafields. Orders read also shows each buyer's billing address, IP address and message; Customers read their names, emails and phones. The token does not expire: delete the API account to end it. An app that creates a webhook with this token puts an x-webhook-token header with a secret of its own in the webhook's headers; BigCommerce sends it on every callback, and nothing signs the body. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /v3/catalog/products` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/catalog/products/get-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 50 by default. |

Yields `{ id: integer; name?: string; sku?: string; price?: number; is_visible?: boolean; date_created?: string; date_modified?: string }`.

Paged (`page`), read with `for await`.

### `api.products.get(…)`

`GET /v3/catalog/products/{productId}` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/catalog/products/get-product>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `productId` | path | `integer` | yes |

Returns `{ data: { id: integer; name?: string; sku?: string; price?: number; is_visible?: boolean; date_created?: string; date_modified?: string } }`.

### `api.orders.list(…)`

`GET /v2/orders` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/orders/get-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 50 by default. |

Yields `{ id: integer; status?: string; status_id?: integer; payment_status?: string; currency_code?: string; total_inc_tax?: string; customer_id?: number; date_created?: string; date_modified?: string }`.

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /v2/orders/{orderId}` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/orders/get-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `orderId` | path | `integer` | yes |

Returns `{ id: integer; status?: string; status_id?: integer; payment_status?: string; currency_code?: string; total_inc_tax?: string; customer_id?: number; date_created?: string; date_modified?: string }`.

### `api.customers.list(…)`

`GET /v3/customers` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/customers/v3/get-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 50 by default. |

Yields `{ id: integer; first_name?: string; last_name?: string; email?: string; phone?: string; date_created?: string; date_modified?: string }`.

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /v2/customers/{customerId}` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/customers/v2/get-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customerId` | path | `integer` | yes |

Returns `{ id: integer; first_name?: string; last_name?: string; email?: string; phone?: string; date_created?: string; date_modified?: string }`.

## Webhook

Header `x-webhook-token` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/bigcommerce`.
