# Medusa

Generated from [`src/catalogue/medusa.ts`](../../src/catalogue/medusa.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `medusa`, imported from `0-integrations/catalogue/medusa`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.medusajs.com/api/admin#2-api-token
- Base URL: `https://{host}/admin`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Medusa backend host | the person |  |  | The host of your Medusa application's backend URL, the server whose routes start with /admin, without https:// (a Medusa Cloud backend is <subdomain>.medusajs.app, or its custom domain), and its port if it is not 443 (api.example.com:8443). A backend on plain HTTP, such as the development server on localhost:9000, or with a certificate that is not publicly trusted, cannot connect. |
| `apiKey` | Secret API key | the person, secret |  |  | A secret API key, made under Settings, then Secret API Keys, in the Medusa Admin. It acts with the roles of the admin user who made it: without the RBAC module (an enterprise feature) Medusa enforces no access control, so the key can do all the Admin API does: create, change and delete products and customers, change and cancel orders and create them from draft orders, create fulfillments and shipments, capture and refund payments, invite and delete admin users, and make more API keys. With the RBAC module, make it as a user whose roles grant only view permissions (the Read only template) and api_key:create, which making a key needs. |

```ts
import { medusa } from '0-integrations/catalogue/medusa';

// In integrations({ ... }):
entries: [medusa],

// The person's form posts { secret: { apiKey }, values: { host } } to https://app.example.com/api/integrations/connect/medusa.
const api = await app.open(medusa, connectionId, owner);
const answer = await api?.products.list();
```

## Operations

A key ending in `?` may be missing or null.

### `products.list`

`GET /products` · [docs](https://docs.medusajs.com/api/admin/products/list-products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The most items a page holds. |

Returns an object with `products` (a list, each an object with `id` (a string), `title?` (a string), `handle?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`offset`): a walk reads the records at `products`.

### `products.get`

`GET /products/{id}` · [docs](https://docs.medusajs.com/api/admin/products/get-a-product)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `product` (an object with `id` (a string), `title?` (a string), `handle?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string)), or null when it is not found.

### `orders.list`

`GET /orders` · [docs](https://docs.medusajs.com/api/admin/orders/list-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The most items a page holds. |
| `customer_id` | query | a string | no |  |

Returns an object with `orders` (a list, each an object with `id` (a string), `status?` (a string), `currency_code?` (a string), `total?` (a number), `customer_id?` (a string), `created_at?` (a string), `updated_at?` (a string), `items?` (a list, each an object with `id` (a string), `product_id?` (a string), `quantity?` (a number), `unit_price?` (a number))).

Paged (`offset`): a walk reads the records at `orders`.

### `orders.get`

`GET /orders/{id}` · [docs](https://docs.medusajs.com/api/admin/orders/get-an-order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `order` (an object with `id` (a string), `status?` (a string), `currency_code?` (a string), `total?` (a number), `customer_id?` (a string), `created_at?` (a string), `updated_at?` (a string), `items?` (a list, each an object with `id` (a string), `product_id?` (a string), `quantity?` (a number), `unit_price?` (a number))), or null when it is not found.

### `customers.list`

`GET /customers` · [docs](https://docs.medusajs.com/api/admin/customers/list-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The most items a page holds. |
| `email` | query | a string | no |  |

Returns an object with `customers` (a list, each an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (a string), `company_name?` (a string), `has_account?` (a boolean), `created_at?` (a string)).

Paged (`offset`): a walk reads the records at `customers`.

### `customers.get`

`GET /customers/{id}` · [docs](https://docs.medusajs.com/api/admin/customers/get-a-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `customer` (an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (a string), `company_name?` (a string), `has_account?` (a boolean), `created_at?` (a string)), or null when it is not found.

### `locations.list`

`GET /stock-locations` · [docs](https://docs.medusajs.com/api/admin/stock-locations/list-stock-locations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The most items a page holds. |

Returns an object with `stock_locations` (a list, each an object with `id` (a string), `name?` (a string)).

Paged (`offset`): a walk reads the records at `stock_locations`.

### `inventoryItems.list`

`GET /inventory-items` · [docs](https://docs.medusajs.com/api/admin/inventory-items/list-inventory-items)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The most items a page holds. |
| `sku` | query | a string | no |  |

Returns an object with `inventory_items` (a list, each an object with `id` (a string), `sku?` (a string), `title?` (a string), `stocked_quantity?` (a number), `reserved_quantity?` (a number), `requires_shipping?` (a boolean)).

Paged (`offset`): a walk reads the records at `inventory_items`.

### `returns.list`

`GET /returns` · [docs](https://docs.medusajs.com/api/admin/returns/list-returns)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The most items a page holds. |
| `order_id` | query | a string | no |  |

Returns an object with `returns` (a list, each an object with `id` (a string), `status?` (a string), `order_id?` (a string), `display_id?` (a number), `refund_amount?` (a number), `created_at?` (a string), `received_at?` (a string)).

Paged (`offset`): a walk reads the records at `returns`.

### `returns.get`

`GET /returns/{id}` · [docs](https://docs.medusajs.com/api/admin/returns/get-a-return)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `return` (an object with `id` (a string), `status?` (a string), `order_id?` (a string), `display_id?` (a number), `refund_amount?` (a number), `created_at?` (a string), `received_at?` (a string)), or null when it is not found.
