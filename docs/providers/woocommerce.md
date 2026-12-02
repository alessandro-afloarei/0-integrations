# WooCommerce

Generated from [`src/catalogue/woocommerce.ts`](../../src/catalogue/woocommerce.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.woocommerce.com/docs/apis/rest-api/authentication/>
- Id: `woocommerce`, imported from `0-integrations/catalogue/woocommerce`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/wp-json/wc/v3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{consumerKey}` and password `{consumerSecret}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Store host | the person |  |  | Your WordPress store's host name as the store's own address writes it, www. included where it has one, without https:// (shop.example.com), and its port if it is not 443 (shop.example.com:8443). The store must answer on HTTPS with a publicly trusted certificate: over plain HTTP WooCommerce asks a signed request this connection does not make, so a store on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. It needs pretty permalinks (Settings \> Permalinks): with the default permalinks the REST API does not work. |
| `consumerKey` | Consumer key | the person |  |  | Make a key under WooCommerce \> Settings \> Advanced \> REST API with Read access, for a WordPress user who may read orders, products, product reviews and customers. |
| `consumerSecret` | Consumer secret | the person, secret |  |  | The key's consumer secret. A Read key cannot create, change or delete anything; it reads all its WordPress user may read through the REST API (it conforms to that user's roles and capabilities): orders and customers with buyers' names, emails, phones, addresses and IP addresses, coupons, reports and settings, payment gateways' settings among them, and, where WooPayments is active, its transactions, authorizations and payouts and customers' saved cards (brand, last four digits and expiry). A server that drops the Authorization header (a "Consumer key is missing" error) cannot connect. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.products.list(…)`

`GET /products` · [docs](<https://woocommerce.github.io/woocommerce-rest-api-docs/#list-all-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Items in a page, 10 by default. |
| `modified_after` | query | a string | no | ISO 8601; only those modified after it. |

Yields each record: an object with `id` (an integer), `name?` (a string), `sku?` (a string), `status?` (a string), `price?` (a string), `stock_quantity?` (an integer), `date_modified_gmt?` (a string), `permalink?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://woocommerce.github.io/woocommerce-rest-api-docs/#retrieve-a-product>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name?` (a string), `sku?` (a string), `status?` (a string), `price?` (a string), `stock_quantity?` (an integer), `date_modified_gmt?` (a string), `permalink?` (a string), or `null` when it is not found.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://woocommerce.github.io/woocommerce-rest-api-docs/#list-all-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Items in a page, 10 by default. |
| `modified_after` | query | a string | no | ISO 8601; only those modified after it. |
| `customer` | query | an integer | no | A customer's id. |

Yields each record: an object with `id` (an integer), `status?` (a string), `currency?` (a string), `total?` (a string), `customer_id?` (an integer), `date_created_gmt?` (a string), `date_modified_gmt?` (a string), `line_items?` (a list, each an object with `id` (an integer), `product_id?` (an integer), `quantity?` (an integer), `total?` (a string)).

Paged (`linkHeader`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://woocommerce.github.io/woocommerce-rest-api-docs/#retrieve-an-order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `currency?` (a string), `total?` (a string), `customer_id?` (an integer), `date_created_gmt?` (a string), `date_modified_gmt?` (a string), `line_items?` (a list, each an object with `id` (an integer), `product_id?` (an integer), `quantity?` (an integer), `total?` (a string)), or `null` when it is not found.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://woocommerce.github.io/woocommerce-rest-api-docs/#list-all-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Items in a page, 10 by default. |
| `email` | query | a string | no |  |

Yields each record: an object with `id` (an integer), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `date_created_gmt?` (a string), `date_modified_gmt?` (a string), `billing?` (an object with `phone?` (a string), `address_1?` (a string), `address_2?` (a string), `city?` (a string), `state?` (a string), `postcode?` (a string), `country?` (a string)).

Paged (`linkHeader`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://woocommerce.github.io/woocommerce-rest-api-docs/#retrieve-a-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `date_created_gmt?` (a string), `date_modified_gmt?` (a string), `billing?` (an object with `phone?` (a string), `address_1?` (a string), `address_2?` (a string), `city?` (a string), `state?` (a string), `postcode?` (a string), `country?` (a string)), or `null` when it is not found.

### `api.reviews.list(…)`

`GET /products/reviews` · [docs](<https://woocommerce.github.io/woocommerce-rest-api-docs/#list-all-product-reviews>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Items in a page, 10 by default. |

Yields each record: an object with `id` (an integer), `product_id?` (an integer), `status?` (a string), `rating?` (an integer), `verified?` (a boolean), `date_created_gmt?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.reviews.get(…)`

`GET /products/reviews/{id}` · [docs](<https://woocommerce.github.io/woocommerce-rest-api-docs/#retrieve-a-product-review>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `product_id?` (an integer), `status?` (a string), `rating?` (an integer), `verified?` (a boolean), `date_created_gmt?` (a string), or `null` when it is not found.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-wc-webhook-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/woocommerce`.
