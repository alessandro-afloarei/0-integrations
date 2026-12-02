# Swell

Generated from [`src/catalogue/swell.ts`](../../src/catalogue/swell.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.swell.is/backend-api/authentication>
- Id: `swell`, imported from `0-integrations/catalogue/swell`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.swell.store`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{storeId}` and password `{secretKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `storeId` | Store ID | the person |  |  | At the top of the API keys page (Developer \> API keys in the Swell dashboard). |
| `secretKey` | Secret key | the person, secret |  |  | A secret key from Developer \> API keys: sk\_live\_ for the live store, sk\_test\_ for its test environment. A secret key has no permissions to narrow: it reads and changes everything in the store. It can create payments, including on customers' saved cards, issue refunds, change and delete orders, customers, products and subscriptions, and send customers email notifications. Add a key for this app alone, so you can revoke it. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.products.list(…)`

`GET /products` · [docs](<https://developers.swell.is/backend-api/products/list-all-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields each record: an object with `id` (a string), `name` (a string), `slug` (a string), `active?` (a boolean), `sku?` (a string), `price?` (a number), `date_created?` (a string), `date_updated?` (a string).

Paged (`page`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://developers.swell.is/backend-api/products/retrieve-a-product>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `slug` (a string), `active?` (a boolean), `sku?` (a string), `price?` (a number), `date_created?` (a string), `date_updated?` (a string).

### `api.orders.list(…)`

`GET /orders` · [docs](<https://developers.swell.is/backend-api/orders/list-all-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields each record: an object with `id` (a string), `number?` (a string), `account_id` (a string), `status?` (a string), `grand_total?` (a number), `currency?` (a string), `date_created?` (a string), `date_updated?` (a string).

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://developers.swell.is/backend-api/orders/retrieve-an-order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `number?` (a string), `account_id` (a string), `status?` (a string), `grand_total?` (a number), `currency?` (a string), `date_created?` (a string), `date_updated?` (a string).

### `api.customers.list(…)`

`GET /accounts` · [docs](<https://developers.swell.is/backend-api/accounts/list-all-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields each record: an object with `id` (a string), `email` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (a string), `type?` (a string), `date_created?` (a string), `date_updated?` (a string).

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /accounts/{id}` · [docs](<https://developers.swell.is/backend-api/accounts/retrieve-an-account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (a string), `type?` (a string), `date_created?` (a string), `date_updated?` (a string).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://developers.swell.is/backend-api/subscriptions/list-all-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields each record: an object with `id` (a string), `account_id?` (a string), `product_id?` (a string), `status?` (a string), `grand_total?` (a number), `currency?` (a string), `date_period_end?` (a string), `date_created?` (a string).

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://developers.swell.is/backend-api/subscriptions/retrieve-a-subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `account_id?` (a string), `product_id?` (a string), `status?` (a string), `grand_total?` (a number), `currency?` (a string), `date_period_end?` (a string), `date_created?` (a string).

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://developers.swell.is/backend-api/shipments/list-all-shipments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields each record: an object with `id` (a string), `order_id` (a string), `number?` (a string), `carrier_name?` (a string), `service_name?` (a string), `tracking_code?` (a string), `canceled?` (a boolean), `date_created?` (a string).

Paged (`page`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{id}` · [docs](<https://developers.swell.is/backend-api/shipments/retrieve-a-shipment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `order_id` (a string), `number?` (a string), `carrier_name?` (a string), `service_name?` (a string), `tracking_code?` (a string), `canceled?` (a boolean), `date_created?` (a string).

### `api.returns.list(…)`

`GET /returns` · [docs](<https://developers.swell.is/backend-api/returns/list-all-returns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Yields each record: an object with `id` (a string), `order_id` (a string), `number?` (a string), `canceled?` (a boolean), `received?` (a boolean), `currency?` (a string), `date_created?` (a string), `date_updated?` (a string).

Paged (`page`), read with `for await`.

### `api.returns.get(…)`

`GET /returns/{id}` · [docs](<https://developers.swell.is/backend-api/returns/retrieve-a-return>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `order_id` (a string), `number?` (a string), `canceled?` (a boolean), `received?` (a boolean), `currency?` (a string), `date_created?` (a string), `date_updated?` (a string).
