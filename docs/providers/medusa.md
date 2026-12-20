# Medusa

Generated from [`src/catalogue/medusa.ts`](../../src/catalogue/medusa.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.medusajs.com/api/admin#2-api-token>
- Import: `import { medusa } from '0-integrations/catalogue/medusa'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/admin`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Basic {token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Medusa backend host | the user | The host of your Medusa application's backend URL, the server whose routes start with /admin, without https:// (a Medusa Cloud backend is \<subdomain\>.medusajs.app, or its custom domain), and its port if it is not 443 (api.example.com:8443). A backend on plain HTTP, such as the development server on localhost:9000, or with a certificate that is not publicly trusted, cannot connect. |
| `apiKey` | Secret API key | the user, secret | A secret API key, made under Settings, then Secret API Keys, in the Medusa Admin. It acts with the roles of the admin user who made it: without the RBAC module (an enterprise feature) Medusa enforces no access control, so the key can do all the Admin API does: create, change and delete products and customers, change and cancel orders and create them from draft orders, create fulfillments and shipments, capture and refund payments, invite and delete admin users, and make more API keys. With the RBAC module, make it as a user whose roles grant only view permissions (the Read only template) and api\_key:create, which making a key needs. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /products` · [docs](<https://docs.medusajs.com/api/admin/products/list-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The most items a page holds. |

Yields `{ id: string; title?: string; handle?: string; status?: string; created_at?: string; updated_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://docs.medusajs.com/api/admin/products/get-a-product>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ product: { id: string; title?: string; handle?: string; status?: string; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.orders.list(…)`

`GET /orders` · [docs](<https://docs.medusajs.com/api/admin/orders/list-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The most items a page holds. |
| `customer_id` | query | `string` | no |  |

Yields `{ id: string; status?: string; currency_code?: string; total?: number; customer_id?: string; created_at?: string; updated_at?: string; items?: { id: string; product_id?: string; quantity?: number; unit_price?: number }[] }`.

Paged (`offset`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://docs.medusajs.com/api/admin/orders/get-an-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ order: { id: string; status?: string; currency_code?: string; total?: number; customer_id?: string; created_at?: string; updated_at?: string; items?: { id: string; product_id?: string; quantity?: number; unit_price?: number }[] } }` (or `null` on 404).

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.medusajs.com/api/admin/customers/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The most items a page holds. |
| `email` | query | `string` | no |  |

Yields `{ id: string; email?: string; first_name?: string; last_name?: string; phone?: string; company_name?: string; has_account?: boolean; created_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://docs.medusajs.com/api/admin/customers/get-a-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ customer: { id: string; email?: string; first_name?: string; last_name?: string; phone?: string; company_name?: string; has_account?: boolean; created_at?: string } }` (or `null` on 404).

### `api.locations.list(…)`

`GET /stock-locations` · [docs](<https://docs.medusajs.com/api/admin/stock-locations/list-stock-locations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The most items a page holds. |

Yields `{ id: string; name?: string }`.

Paged (`offset`), read with `for await`.

### `api.inventoryItems.list(…)`

`GET /inventory-items` · [docs](<https://docs.medusajs.com/api/admin/inventory-items/list-inventory-items>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The most items a page holds. |
| `sku` | query | `string` | no |  |

Yields `{ id: string; sku?: string; title?: string; stocked_quantity?: number; reserved_quantity?: number; requires_shipping?: boolean }`.

Paged (`offset`), read with `for await`.

### `api.returns.list(…)`

`GET /returns` · [docs](<https://docs.medusajs.com/api/admin/returns/list-returns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The most items a page holds. |
| `order_id` | query | `string` | no |  |

Yields `{ id: string; status?: string; order_id?: string; display_id?: number; refund_amount?: number; created_at?: string; received_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.returns.get(…)`

`GET /returns/{id}` · [docs](<https://docs.medusajs.com/api/admin/returns/get-a-return>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ return: { id: string; status?: string; order_id?: string; display_id?: number; refund_amount?: number; created_at?: string; received_at?: string } }` (or `null` on 404).
