# WooCommerce

Generated from [`src/catalogue/woocommerce.ts`](../../src/catalogue/woocommerce.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `woocommerce`, imported from `0-integrations/catalogue/woocommerce`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.woocommerce.com/docs/apis/rest-api/authentication/
- Base URL: `https://{host}/wp-json/wc/v3`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Store host | the person |  |  | Your WordPress store's host name as the store's own address writes it, www. included where it has one, without https:// (shop.example.com), and its port if it is not 443 (shop.example.com:8443). The store must answer on HTTPS with a publicly trusted certificate: over plain HTTP WooCommerce asks a signed request this connection does not make, so a store on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. It needs pretty permalinks (Settings > Permalinks): with the default permalinks the REST API does not work. |
| `consumerKey` | Consumer key | the person |  |  | Make a key under WooCommerce > Settings > Advanced > REST API with Read access, for a WordPress user who may read orders, products, product reviews and customers. |
| `consumerSecret` | Consumer secret | the person, secret |  |  | The key's consumer secret. A Read key cannot create, change or delete anything; it reads all its WordPress user may read through the REST API (it conforms to that user's roles and capabilities): orders and customers with buyers' names, emails, phones, addresses and IP addresses, coupons, reports and settings, payment gateways' settings among them, and, where WooPayments is active, its transactions, authorizations and payouts and customers' saved cards (brand, last four digits and expiry). A server that drops the Authorization header (a "Consumer key is missing" error) cannot connect. |

```ts
import { woocommerce } from '0-integrations/catalogue/woocommerce';

// In integrations({ ... }):
entries: [woocommerce],

// The person's form posts { secret: { consumerSecret }, values: { host, consumerKey } } to https://app.example.com/api/integrations/connect/woocommerce.
const api = await app.open(woocommerce, connectionId, owner);
const answer = await api?.products.list();
```

## Operations

A key ending in `?` may be missing or null.

### `products.list`

`GET /products` · [docs](https://woocommerce.github.io/woocommerce-rest-api-docs/#list-all-products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Items in a page, 10 by default. |
| `modified_after` | query | a string | no | ISO 8601; only those modified after it. |

Returns a list, each an object with `id` (an integer), `name?` (a string), `sku?` (a string), `status?` (a string), `price?` (a string), `stock_quantity?` (an integer), `date_modified_gmt?` (a string), `permalink?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `products.get`

`GET /products/{id}` · [docs](https://woocommerce.github.io/woocommerce-rest-api-docs/#retrieve-a-product)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name?` (a string), `sku?` (a string), `status?` (a string), `price?` (a string), `stock_quantity?` (an integer), `date_modified_gmt?` (a string), `permalink?` (a string), or null when it is not found.

### `orders.list`

`GET /orders` · [docs](https://woocommerce.github.io/woocommerce-rest-api-docs/#list-all-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Items in a page, 10 by default. |
| `modified_after` | query | a string | no | ISO 8601; only those modified after it. |
| `customer` | query | an integer | no | A customer's id. |

Returns a list, each an object with `id` (an integer), `status?` (a string), `currency?` (a string), `total?` (a string), `customer_id?` (an integer), `date_created_gmt?` (a string), `date_modified_gmt?` (a string), `line_items?` (a list, each an object with `id` (an integer), `product_id?` (an integer), `quantity?` (an integer), `total?` (a string)).

Paged (`linkHeader`): a walk reads each answer.

### `orders.get`

`GET /orders/{id}` · [docs](https://woocommerce.github.io/woocommerce-rest-api-docs/#retrieve-an-order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `currency?` (a string), `total?` (a string), `customer_id?` (an integer), `date_created_gmt?` (a string), `date_modified_gmt?` (a string), `line_items?` (a list, each an object with `id` (an integer), `product_id?` (an integer), `quantity?` (an integer), `total?` (a string)), or null when it is not found.

### `customers.list`

`GET /customers` · [docs](https://woocommerce.github.io/woocommerce-rest-api-docs/#list-all-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Items in a page, 10 by default. |
| `email` | query | a string | no |  |

Returns a list, each an object with `id` (an integer), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `date_created_gmt?` (a string), `date_modified_gmt?` (a string), `billing?` (an object with `phone?` (a string), `address_1?` (a string), `address_2?` (a string), `city?` (a string), `state?` (a string), `postcode?` (a string), `country?` (a string)).

Paged (`linkHeader`): a walk reads each answer.

### `customers.get`

`GET /customers/{id}` · [docs](https://woocommerce.github.io/woocommerce-rest-api-docs/#retrieve-a-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `date_created_gmt?` (a string), `date_modified_gmt?` (a string), `billing?` (an object with `phone?` (a string), `address_1?` (a string), `address_2?` (a string), `city?` (a string), `state?` (a string), `postcode?` (a string), `country?` (a string)), or null when it is not found.

### `reviews.list`

`GET /products/reviews` · [docs](https://woocommerce.github.io/woocommerce-rest-api-docs/#list-all-product-reviews)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Items in a page, 10 by default. |

Returns a list, each an object with `id` (an integer), `product_id?` (an integer), `status?` (a string), `rating?` (an integer), `verified?` (a boolean), `date_created_gmt?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `reviews.get`

`GET /products/reviews/{id}` · [docs](https://woocommerce.github.io/woocommerce-rest-api-docs/#retrieve-a-product-review)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `product_id?` (an integer), `status?` (a string), `rating?` (an integer), `verified?` (a boolean), `date_created_gmt?` (a string), or null when it is not found.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-wc-webhook-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/woocommerce` once `webhooks: { secrets: { woocommerce: secret } }` holds the secret.
