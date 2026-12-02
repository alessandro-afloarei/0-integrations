# Yotpo

Generated from [`src/catalogue/yotpo.ts`](../../src/catalogue/yotpo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.yotpo.com/reference/yotpo-authentication>
- Id: `yotpo`, imported from `0-integrations/catalogue/yotpo`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.yotpo.com/core/v3/stores/{storeId}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://api.yotpo.com/core/v3/stores/{storeId}/access_tokens` for a short-lived token, sent on every call in the `x-yotpo-token` header and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `storeId` | Store ID | the person |  |  | Your Yotpo Store ID (formerly called the app key): every API path names it. |
| `apiSecret` | API secret | the person, secret |  |  | For your own Yotpo store: Yotpo says this token integrates one merchant's store, and an app that many merchants install uses its app partners OAuth 2.0 instead, which this connection does not offer (Yotpo admits partners after a qualification, and their apps are installed through Yotpo). Only a Yotpo account admin can see the API secret: a teammate with staff permissions cannot connect. No Yotpo page offers a read-only secret: the token reaches the whole store on api.yotpo.com, so it can also create and update orders, fulfillments, products, collections and customers (an order with a successful fulfillment can send its customer a review request email), send the store's events with shopper data to any address through webhook subscriptions, move customers between VIP tiers, and delete or anonymize a shopper's data. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.products.list(…)`

`GET /products` · [docs](<https://docs.yotpo.com/reference/retrieve-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results a page, from 1 to 100; 100 by default. |
| `external_ids` | query, first page only | a string | no | Up to 100 of your store's product ids, comma-separated; not with `limit`, and the answer is one page. |

Yields each record: an object with `yotpo_id` (an integer), `external_id?` (a string), `name?` (a string), `status?` (a string), `url?` (a string), `price?` (a number), `currency?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.products.get(…)`

`GET /products/{yotpo_product_id}` · [docs](<https://docs.yotpo.com/reference/retrieve-product-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `yotpo_product_id` | path | an integer | yes |  |

Returns an object with `product` (an object with `yotpo_id` (an integer), `external_id?` (a string), `name?` (a string), `status?` (a string), `url?` (a string), `price?` (a number), `currency?` (a string), `updated_at?` (a string)), or `null` when it is not found.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://docs.yotpo.com/reference/retrieve-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results a page, from 1 to 100; 100 by default. |
| `external_ids` | query, first page only | a string | no | Up to 100 of your store's order ids, comma-separated without spaces; not with `limit`. |
| `order_date_min` | query | a string | no | Orders created on or after this time, a full ISO 8601 date and time (2024-01-01T00:00:00Z); a date alone is refused. |
| `order_date_max` | query | a string | no | Orders created on or before this time, a full ISO 8601 date and time (2024-01-01T00:00:00Z); a date alone is refused. |

Yields each record: an object with `yotpo_id` (an integer), `external_id?` (a string), `order_date?` (a string), `total_price?` (a number), `currency?` (a string), `payment_status?` (a string), `customer?` (an object with `external_id?` (a string)), `line_items?` (a list, each an object with `product_id?` (an integer), `external_product_id?` (a string), `quantity?` (an integer)).

Paged (`cursor`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{yotpo_order_id}` · [docs](<https://docs.yotpo.com/reference/retrieve-order-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `yotpo_order_id` | path | a string | yes |  |

Returns an object with `order` (an object with `yotpo_id` (an integer), `external_id?` (a string), `order_date?` (a string), `total_price?` (a number), `currency?` (a string), `payment_status?` (a string), `customer?` (an object with `external_id?` (a string)), `line_items?` (a list, each an object with `product_id?` (an integer), `external_product_id?` (a string), `quantity?` (an integer))), or `null` when it is not found.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.yotpo.com/reference/retrieve-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results a page, from 1 to 100; 100 by default. |
| `external_ids` | query, first page only | a string | no | Up to 100 of your store's customer ids, comma-separated without spaces; not with `limit`. |
| `email` | query | a string | no | The customer's email address. |
| `phone_number` | query | a string | no | In E.164 form (+11231234567); customers may share one. |
| `updated_at_min` | query | a string | no | Customers updated from this day, YYYY-MM-DD. |

Yields each record: an object with `external_id?` (a string), `email?` (a string), `phone_number?` (a string), `first_name?` (a string), `last_name?` (a string), `account_created_at?` (a string), `account_updated_at?` (a string).

Paged (`cursor`), read with `for await`.
