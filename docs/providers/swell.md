# Swell

Generated from [`src/catalogue/swell.ts`](../../src/catalogue/swell.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `swell`, imported from `0-integrations/catalogue/swell`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.swell.is/backend-api/authentication
- Base URL: `https://api.swell.store`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `storeId` | Store ID | the person |  |  | At the top of the API keys page (Developer > API keys in the Swell dashboard). |
| `secretKey` | Secret key | the person, secret |  |  | A secret key from Developer > API keys: sk_live_ for the live store, sk_test_ for its test environment. A secret key has no permissions to narrow: it reads and changes everything in the store. It can create payments, including on customers' saved cards, issue refunds, change and delete orders, customers, products and subscriptions, and send customers email notifications. Add a key for this app alone, so you can revoke it. |

```ts
import { swell } from '0-integrations/catalogue/swell';

// In integrations({ ... }):
entries: [swell],

// The person's form posts { secret: { secretKey }, values: { storeId } } to https://app.example.com/api/integrations/connect/swell.
const api = await app.open(swell, connectionId, owner);
const answer = await api?.products.list();
```

## Operations

A key ending in `?` may be missing or null.

### `products.list`

`GET /products` · [docs](https://developers.swell.is/backend-api/products/list-all-products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Returns an object with `results` (a list, each an object with `id` (a string), `name` (a string), `slug` (a string), `active?` (a boolean), `sku?` (a string), `price?` (a number), `date_created?` (a string), `date_updated?` (a string)).

Paged (`page`): a walk reads the records at `results`.

### `products.get`

`GET /products/{id}` · [docs](https://developers.swell.is/backend-api/products/retrieve-a-product)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `slug` (a string), `active?` (a boolean), `sku?` (a string), `price?` (a number), `date_created?` (a string), `date_updated?` (a string).

### `orders.list`

`GET /orders` · [docs](https://developers.swell.is/backend-api/orders/list-all-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Returns an object with `results` (a list, each an object with `id` (a string), `number?` (a string), `account_id` (a string), `status?` (a string), `grand_total?` (a number), `currency?` (a string), `date_created?` (a string), `date_updated?` (a string)).

Paged (`page`): a walk reads the records at `results`.

### `orders.get`

`GET /orders/{id}` · [docs](https://developers.swell.is/backend-api/orders/retrieve-an-order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `number?` (a string), `account_id` (a string), `status?` (a string), `grand_total?` (a number), `currency?` (a string), `date_created?` (a string), `date_updated?` (a string).

### `customers.list`

`GET /accounts` · [docs](https://developers.swell.is/backend-api/accounts/list-all-accounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Returns an object with `results` (a list, each an object with `id` (a string), `email` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (a string), `type?` (a string), `date_created?` (a string), `date_updated?` (a string)).

Paged (`page`): a walk reads the records at `results`.

### `customers.get`

`GET /accounts/{id}` · [docs](https://developers.swell.is/backend-api/accounts/retrieve-an-account)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (a string), `type?` (a string), `date_created?` (a string), `date_updated?` (a string).

### `subscriptions.list`

`GET /subscriptions` · [docs](https://developers.swell.is/backend-api/subscriptions/list-all-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Returns an object with `results` (a list, each an object with `id` (a string), `account_id?` (a string), `product_id?` (a string), `status?` (a string), `grand_total?` (a number), `currency?` (a string), `date_period_end?` (a string), `date_created?` (a string)).

Paged (`page`): a walk reads the records at `results`.

### `subscriptions.get`

`GET /subscriptions/{id}` · [docs](https://developers.swell.is/backend-api/subscriptions/retrieve-a-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `account_id?` (a string), `product_id?` (a string), `status?` (a string), `grand_total?` (a number), `currency?` (a string), `date_period_end?` (a string), `date_created?` (a string).

### `shipments.list`

`GET /shipments` · [docs](https://developers.swell.is/backend-api/shipments/list-all-shipments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Returns an object with `results` (a list, each an object with `id` (a string), `order_id` (a string), `number?` (a string), `carrier_name?` (a string), `service_name?` (a string), `tracking_code?` (a string), `canceled?` (a boolean), `date_created?` (a string)).

Paged (`page`): a walk reads the records at `results`.

### `shipments.get`

`GET /shipments/{id}` · [docs](https://developers.swell.is/backend-api/shipments/retrieve-a-shipment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `order_id` (a string), `number?` (a string), `carrier_name?` (a string), `service_name?` (a string), `tracking_code?` (a string), `canceled?` (a boolean), `date_created?` (a string).

### `returns.list`

`GET /returns` · [docs](https://developers.swell.is/backend-api/returns/list-all-returns)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 1 to 1000 (15 by default). |

Returns an object with `results` (a list, each an object with `id` (a string), `order_id` (a string), `number?` (a string), `canceled?` (a boolean), `received?` (a boolean), `currency?` (a string), `date_created?` (a string), `date_updated?` (a string)).

Paged (`page`): a walk reads the records at `results`.

### `returns.get`

`GET /returns/{id}` · [docs](https://developers.swell.is/backend-api/returns/retrieve-a-return)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `order_id` (a string), `number?` (a string), `canceled?` (a boolean), `received?` (a boolean), `currency?` (a string), `date_created?` (a string), `date_updated?` (a string).
