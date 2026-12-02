# Square

Generated from [`src/catalogue/square.ts`](../../src/catalogue/square.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `square`, imported from `0-integrations/catalogue/square`
- Categories: finance, ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.squareup.com/docs/oauth-api/overview
- Base URL: `https://{host}/v2`

## Sign-in

### OAuth 2

The person consents at `https://{host}/oauth2/authorize`; the code is exchanged at `https://{host}/oauth2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the app | `connect.squareup.com` | `connect.squareup.com`, `connect.squareupsandbox.com` | Production, or the Sandbox for testing: each has its own application ID, secret and tokens. |

Before consenting, the person reads: “It can read your business and locations, customers with their groups and segments, invoices, payments and refunds, cards on file, Terminal checkouts, refunds and actions, subscriptions, the catalog, orders, inventory, and the custom attributes of your business, locations, customers and orders, and it can create, change and delete customers, customer groups and customer custom attributes, and add or delete a customer's card on file through Square's deprecated customer card calls. A connection made before this app asked for a new permission must connect again to grant it.”

- Scopes asked: `MERCHANT_PROFILE_READ`, `CUSTOMERS_READ`, `CUSTOMERS_WRITE`, `INVOICES_READ`, `PAYMENTS_READ`, `SUBSCRIPTIONS_READ`, `ITEMS_READ`, `ORDERS_READ`, `INVENTORY_READ`.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/oauth2/token`.
- Revoke: none declared.

```ts
import { square } from '0-integrations/catalogue/square';

// In integrations({ ... }):
entries: [square],
oauth: { square: { client: { clientId, clientSecret }, values: { host: "connect.squareup.com" } } },

// Redirect URI: https://app.example.com/api/integrations/callback/square; the person starts with a form posted to https://app.example.com/api/integrations/connect/square.
const api = await app.open(square, connectionId, owner);
const answer = await api?.customers.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the person | `connect.squareup.com` | `connect.squareup.com`, `connect.squareupsandbox.com` | Production, or the Sandbox for testing: each has its own application ID, secret and tokens. |
| `accessToken` | Personal access token | the person, secret |  |  | For your own Square account: the personal access token on your application's Credentials page in the Developer Console, for the environment chosen. It has every permission of the account, orders and inventory counts included. Square forbids asking sellers for theirs: an app for other sellers uses OAuth. |

```ts
import { square } from '0-integrations/catalogue/square';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(square, 'key')],

// The person's form posts { secret: { accessToken }, values: { host } } to https://app.example.com/api/integrations/connect/square.
const api = await app.open(square, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://developer.squareup.com/reference/square/customers-api/list-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, from 1 to 100. |

Returns an object with `customers?` (a list, each an object with `id` (a string), `given_name?` (a string), `family_name?` (a string), `company_name?` (a string), `email_address?` (a string), `phone_number?` (a string), `created_at?` (a string), `updated_at?` (a string)), `cursor?` (a string).

Paged (`cursor`): a walk reads the records at `customers`.

### `customers.get`

`GET /customers/{customer_id}` · [docs](https://developer.squareup.com/reference/square/customers-api/retrieve-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `customer` (an object with `id` (a string), `given_name?` (a string), `family_name?` (a string), `company_name?` (a string), `email_address?` (a string), `phone_number?` (a string), `created_at?` (a string), `updated_at?` (a string)), or null when it is not found.

### `customers.create`

`POST /customers` · [docs](https://developer.squareup.com/reference/square/customers-api/create-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `given_name` | body | a string | no |  |
| `family_name` | body | a string | no |  |
| `company_name` | body | a string | no |  |
| `email_address` | body | a string | no |  |
| `phone_number` | body | a string | no |  |
| `address` | body | an object with `address_line_1?` (a string), `address_line_2?` (a string), `locality?` (a string), `administrative_district_level_1?` (a string), `postal_code?` (a string), `country?` (a string) | no |  |
| `reference_id` | body | a string | no |  |
| `note` | body | a string | no |  |
| `idempotency_key` | body | a string | no |  |

Give every argument of at least one set: `given_name`; or `family_name`; or `company_name`; or `email_address`; or `phone_number`.

Returns an object with `customer` (an object with `id` (a string), `given_name?` (a string), `family_name?` (a string), `company_name?` (a string), `email_address?` (a string), `phone_number?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `customers.update`

`PUT /customers/{customer_id}` · [docs](https://developer.squareup.com/reference/square/customers-api/update-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |
| `given_name` | body | a string, or null | no |  |
| `family_name` | body | a string, or null | no |  |
| `company_name` | body | a string, or null | no |  |
| `email_address` | body | a string, or null | no |  |
| `phone_number` | body | a string, or null | no |  |
| `address` | body | an object with `address_line_1?` (a string), `address_line_2?` (a string), `locality?` (a string), `administrative_district_level_1?` (a string), `postal_code?` (a string), `country?` (a string), or null | no |  |
| `reference_id` | body | a string, or null | no |  |
| `note` | body | a string, or null | no |  |
| `version` | body | an integer | no | The profile's current version, for optimistic concurrency. |

Returns an object with `customer` (an object with `id` (a string), `given_name?` (a string), `family_name?` (a string), `company_name?` (a string), `email_address?` (a string), `phone_number?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `invoices.list`

`GET /invoices` · [docs](https://developer.squareup.com/reference/square/invoices-api/list-invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_id` | query | a string | yes |  |
| `limit` | query | an integer | no | 100 by default, at most 200. |

Returns an object with `invoices?` (a list, each an object with `id` (a string), `invoice_number?` (a string), `title?` (a string), `status?` (a string), `order_id?` (a string), `location_id?` (a string), `public_url?` (a string), `created_at?` (a string)), `cursor?` (a string).

Paged (`cursor`): a walk reads the records at `invoices`.

### `invoices.get`

`GET /invoices/{invoice_id}` · [docs](https://developer.squareup.com/reference/square/invoices-api/get-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_id` | path | a string | yes |  |

Returns an object with `invoice` (an object with `id` (a string), `invoice_number?` (a string), `title?` (a string), `status?` (a string), `order_id?` (a string), `location_id?` (a string), `public_url?` (a string), `created_at?` (a string)), or null when it is not found.

### `payments.list`

`GET /payments` · [docs](https://developer.squareup.com/reference/square/payments-api/list-payments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `begin_time` | query | a string | no | RFC 3339; a year ago by default. |
| `end_time` | query | a string | no | RFC 3339; now by default. |
| `location_id` | query | a string | no | The main location by default. |
| `limit` | query | an integer | no | 100, the default and the maximum. |

Returns an object with `payments?` (a list, each an object with `id` (a string), `status?` (a string), `amount_money?` (an object with `amount?` (an integer), `currency?` (a string)), `customer_id?` (a string), `order_id?` (a string), `location_id?` (a string), `created_at?` (a string), `updated_at?` (a string)), `cursor?` (a string).

Paged (`cursor`): a walk reads the records at `payments`.

### `payments.get`

`GET /payments/{payment_id}` · [docs](https://developer.squareup.com/reference/square/payments-api/get-payment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `payment_id` | path | a string | yes |  |

Returns an object with `payment` (an object with `id` (a string), `status?` (a string), `amount_money?` (an object with `amount?` (an integer), `currency?` (a string)), `customer_id?` (a string), `order_id?` (a string), `location_id?` (a string), `created_at?` (a string), `updated_at?` (a string)), or null when it is not found.

### `subscriptions.search`

`POST /subscriptions/search` · [docs](https://developer.squareup.com/reference/square/subscriptions-api/search-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | any JSON value | no | Filters (location_ids, customer_ids, …); none returns every subscription. |
| `limit` | body | an integer | no |  |

Returns an object with `subscriptions?` (a list, each an object with `id` (a string), `status?` (a string), `customer_id?` (a string), `plan_variation_id?` (a string), `location_id?` (a string), `start_date?` (a string), `created_at?` (a string)), `cursor?` (a string).

Paged (`cursor`): a walk reads the records at `subscriptions`.

### `subscriptions.get`

`GET /subscriptions/{subscription_id}` · [docs](https://developer.squareup.com/reference/square/subscriptions-api/retrieve-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | a string | yes |  |

Returns an object with `subscription` (an object with `id` (a string), `status?` (a string), `customer_id?` (a string), `plan_variation_id?` (a string), `location_id?` (a string), `start_date?` (a string), `created_at?` (a string)), or null when it is not found.

### `items.list`

`GET /catalog/list` · [docs](https://developer.squareup.com/reference/square/catalog-api/list-catalog)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `types` | query | `ITEM` | yes | ITEM: the catalog's items. |

Returns an object with `objects?` (a list, each an object with `type` (a string), `id` (a string), `updated_at?` (a string), `is_deleted?` (a boolean), `item_data?` (an object with `name?` (a string))), `cursor?` (a string).

Paged (`cursor`): a walk reads the records at `objects`.

### `orders.search`

`POST /orders/search` · [docs](https://developer.squareup.com/reference/square/orders-api/search-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_ids` | body | a list, each a string | yes | The locations to search, at most 10, of one seller. |
| `limit` | body | an integer | no | 500 by default, at most 1000. |

Returns an object with `orders?` (a list, each an object with `id` (a string), `location_id` (a string), `customer_id?` (a string), `state?` (a string), `total_money?` (an object with `amount?` (an integer), `currency?` (a string)), `line_items?` (a list, each an object with `uid?` (a string), `name?` (a string), `quantity` (a string), `catalog_object_id?` (a string)), `created_at?` (a string), `updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `orders`.

### `orders.get`

`GET /orders/{order_id}` · [docs](https://developer.squareup.com/reference/square/orders-api/retrieve-order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_id` | path | a string | yes |  |

Returns an object with `order` (an object with `id` (a string), `location_id` (a string), `customer_id?` (a string), `state?` (a string), `total_money?` (an object with `amount?` (an integer), `currency?` (a string)), `line_items?` (a list, each an object with `uid?` (a string), `name?` (a string), `quantity` (a string), `catalog_object_id?` (a string)), `created_at?` (a string), `updated_at?` (a string)), or null when it is not found.

### `locations.list`

`GET /locations` · [docs](https://developer.squareup.com/reference/square/locations-api/list-locations)

Returns an object with `locations?` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `type?` (a string), `currency?` (a string), `created_at?` (a string)).

### `inventoryCounts.list`

`POST /inventory/counts/batch-retrieve` · [docs](https://developer.squareup.com/reference/square/inventory-api/batch-retrieve-inventory-counts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_ids` | body | a list, each a string | no | Only these locations. |
| `catalog_object_ids` | body | a list, each a string | no | Only these catalog objects. |
| `limit` | body | an integer | no | 1 to 1000. |

Returns an object with `counts?` (a list, each an object with `catalog_object_id?` (a string), `catalog_object_type?` (a string), `state?` (a string), `location_id?` (a string), `quantity?` (a string), `calculated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `counts`.

## Webhook

HMAC-SHA256 of `{url}{body}`, base64, in the `x-square-hmacsha256-signature` header.
Each delivery is deduped on `event_id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/square` once `webhooks: { secrets: { square: secret } }` holds the secret.
