# BigCommerce

Generated from [`src/catalogue/bigcommerce.ts`](../../src/catalogue/bigcommerce.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.bigcommerce.com/developer/docs/overview/api-fundamentals/api-accounts>
- Id: `bigcommerce`, imported from `0-integrations/catalogue/bigcommerce`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.bigcommerce.com/stores/{storeHash}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-auth-token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `storeHash` | Store hash | the person |  |  | The part after /stores/ in your API account's API path: abc123 for https://api.bigcommerce.com/stores/abc123/. |
| `accessToken` | Access token | the person, secret |  |  | Create a store-level API account under Settings, Store-level API accounts, with the read-only Products, Orders, Customers and Information \& Settings scopes; its scopes cannot be changed later. Every account also has the default scope, which reaches the store's webhooks and has no read-only form, and Metafields Access, standard by default, which creates and manages the account's own metafields. Orders read also shows each buyer's billing address, IP address and message; Customers read their names, emails and phones. The token does not expire: delete the API account to end it. An app that creates a webhook with this token puts an x-webhook-token header with a secret of its own in the webhook's headers; BigCommerce sends it on every callback, and nothing signs the body. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.products.list(…)`

`GET /v3/catalog/products` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/catalog/products/get-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 50 by default. |

Yields each record: an object with `id` (an integer), `name?` (a string), `sku?` (a string), `price?` (a number), `is_visible?` (a boolean), `date_created?` (a string), `date_modified?` (a string).

Paged (`page`), read with `for await`.

### `api.products.get(…)`

`GET /v3/catalog/products/{productId}` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/catalog/products/get-product>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `productId` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `name?` (a string), `sku?` (a string), `price?` (a number), `is_visible?` (a boolean), `date_created?` (a string), `date_modified?` (a string)).

### `api.orders.list(…)`

`GET /v2/orders` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/orders/get-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 50 by default. |

Yields each record: an object with `id` (an integer), `status?` (a string), `status_id?` (an integer), `payment_status?` (a string), `currency_code?` (a string), `total_inc_tax?` (a string), `customer_id?` (a number), `date_created?` (a string), `date_modified?` (a string).

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /v2/orders/{orderId}` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/orders/get-order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `orderId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `status_id?` (an integer), `payment_status?` (a string), `currency_code?` (a string), `total_inc_tax?` (a string), `customer_id?` (a number), `date_created?` (a string), `date_modified?` (a string).

### `api.customers.list(…)`

`GET /v3/customers` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/customers/v3/get-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 50 by default. |

Yields each record: an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `phone?` (a string), `date_created?` (a string), `date_modified?` (a string).

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /v2/customers/{customerId}` · [docs](<https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/customers/v2/get-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `phone?` (a string), `date_created?` (a string), `date_modified?` (a string).

## Webhook

The `x-webhook-token` header is the secret itself.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/bigcommerce`.
