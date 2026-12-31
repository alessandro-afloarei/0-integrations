# Square

Generated from [`src/catalogue/square.ts`](../../src/catalogue/square.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.squareup.com/docs/oauth-api/overview>
- Import: `import { square } from '0-integrations/catalogue/square'`
- Categories: finance, ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.square` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{host}/oauth2/authorize`; the code is exchanged at `https://{host}/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the app (pin it in `oauth.square.values`) | `connect.squareup.com` | `connect.squareup.com`, `connect.squareupsandbox.com` | Production, or the Sandbox for testing: each has its own application ID, secret and tokens. |

Before consenting, the user reads: “It can read your business and locations, customers with their groups and segments, invoices, payments and refunds, cards on file, Terminal checkouts, refunds and actions, subscriptions, the catalog, orders, inventory, and the custom attributes of your business, locations, customers and orders, and it can create, change and delete customers, customer groups and customer custom attributes, and add or delete a customer's card on file through Square's deprecated customer card calls. A connection made before this app asked for a new permission must connect again to grant it.”

- Redirect URI: `<baseUrl>/callback/square`.
- Scopes: `MERCHANT_PROFILE_READ`, `CUSTOMERS_READ`, `CUSTOMERS_WRITE`, `INVOICES_READ`, `PAYMENTS_READ`, `SUBSCRIPTIONS_READ`, `ITEMS_READ`, `ORDERS_READ`, `INVENTORY_READ`.
- Refresh: `https://{host}/oauth2/token`.
- Revoke: none declared.

### Key

Use `signInWith(square, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the user | `connect.squareup.com` | `connect.squareup.com`, `connect.squareupsandbox.com` | Production, or the Sandbox for testing: each has its own application ID, secret and tokens. |
| `accessToken` | Personal access token | the user, secret |  |  | For your own Square account: the personal access token on your application's Credentials page in the Developer Console, for the environment chosen. It has every permission of the account, orders and inventory counts included. Square forbids asking sellers for theirs: an app for other sellers uses OAuth. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.squareup.com/reference/square/customers-api/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default, from 1 to 100. |

Yields `{ id: string; given_name?: string; family_name?: string; company_name?: string; email_address?: string; phone_number?: string; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://developer.squareup.com/reference/square/customers-api/retrieve-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer_id` | path | `string` | yes |

Returns `{ customer: { id: string; given_name?: string; family_name?: string; company_name?: string; email_address?: string; phone_number?: string; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://developer.squareup.com/reference/square/customers-api/create-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `given_name` | body | `string` | no |
| `family_name` | body | `string` | no |
| `company_name` | body | `string` | no |
| `email_address` | body | `string` | no |
| `phone_number` | body | `string` | no |
| `address` | body | `{ address_line_1?: string; address_line_2?: string; locality?: string; administrative_district_level_1?: string; postal_code?: string; country?: string }` | no |
| `reference_id` | body | `string` | no |
| `note` | body | `string` | no |
| `idempotency_key` | body | `string` | no |

Require at least one set: `given_name`; or `family_name`; or `company_name`; or `email_address`; or `phone_number`.

Returns `{ customer: { id: string; given_name?: string; family_name?: string; company_name?: string; email_address?: string; phone_number?: string; created_at?: string; updated_at?: string } }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once), sent as `idempotency_key`.

### `api.customers.update(…)`

`PUT /customers/{customer_id}` · [docs](<https://developer.squareup.com/reference/square/customers-api/update-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | `string` | yes |  |
| `given_name` | body | `string` or `null` | no |  |
| `family_name` | body | `string` or `null` | no |  |
| `company_name` | body | `string` or `null` | no |  |
| `email_address` | body | `string` or `null` | no |  |
| `phone_number` | body | `string` or `null` | no |  |
| `address` | body | `{ address_line_1?: string; address_line_2?: string; locality?: string; administrative_district_level_1?: string; postal_code?: string; country?: string }` or `null` | no |  |
| `reference_id` | body | `string` or `null` | no |  |
| `note` | body | `string` or `null` | no |  |
| `version` | body | `integer` | no | The profile's current version, for optimistic concurrency. |

Returns `{ customer: { id: string; given_name?: string; family_name?: string; company_name?: string; email_address?: string; phone_number?: string; created_at?: string; updated_at?: string } }`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://developer.squareup.com/reference/square/invoices-api/list-invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_id` | query | `string` | yes |  |
| `limit` | query | `integer` | no | 100 by default, at most 200. |

Yields `{ id: string; invoice_number?: string; title?: string; status?: string; order_id?: string; location_id?: string; public_url?: string; created_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{invoice_id}` · [docs](<https://developer.squareup.com/reference/square/invoices-api/get-invoice>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoice_id` | path | `string` | yes |

Returns `{ invoice: { id: string; invoice_number?: string; title?: string; status?: string; order_id?: string; location_id?: string; public_url?: string; created_at?: string } }` (or `null` on 404).

### `api.payments.list(…)`

`GET /payments` · [docs](<https://developer.squareup.com/reference/square/payments-api/list-payments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `begin_time` | query | `string` | no | RFC 3339; a year ago by default. |
| `end_time` | query | `string` | no | RFC 3339; now by default. |
| `updated_at_begin_time` | query | `string` | no | RFC 3339: only payments updated from this time on, by their `updated_at`. |
| `location_id` | query | `string` | no | The main location by default. |
| `limit` | query | `integer` | no | 100, the default and the maximum. |

Yields `{ id: string; status?: string; amount_money?: { amount?: integer; currency?: string }; customer_id?: string; order_id?: string; location_id?: string; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at_begin_time`.

### `api.payments.get(…)`

`GET /payments/{payment_id}` · [docs](<https://developer.squareup.com/reference/square/payments-api/get-payment>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `payment_id` | path | `string` | yes |

Returns `{ payment: { id: string; status?: string; amount_money?: { amount?: integer; currency?: string }; customer_id?: string; order_id?: string; location_id?: string; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.subscriptions.search(…)`

`POST /subscriptions/search` · [docs](<https://developer.squareup.com/reference/square/subscriptions-api/search-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `unknown` | no | Filters (location\_ids, customer\_ids, …); none returns every subscription. |
| `limit` | body | `integer` | no |  |

Yields `{ id: string; status?: string; customer_id?: string; plan_variation_id?: string; location_id?: string; start_date?: string; created_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}` · [docs](<https://developer.squareup.com/reference/square/subscriptions-api/retrieve-subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `subscription_id` | path | `string` | yes |

Returns `{ subscription: { id: string; status?: string; customer_id?: string; plan_variation_id?: string; location_id?: string; start_date?: string; created_at?: string } }` (or `null` on 404).

### `api.items.list(…)`

`GET /catalog/list` · [docs](<https://developer.squareup.com/reference/square/catalog-api/list-catalog>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `types` | query | `"ITEM"` | yes | ITEM: the catalog's items. |

Yields `{ type: string; id: string; updated_at?: string; is_deleted?: boolean; item_data?: { name?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.orders.search(…)`

`POST /orders/search` · [docs](<https://developer.squareup.com/reference/square/orders-api/search-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_ids` | body | `string[]` | yes | The locations to search, at most 10, of one seller. |
| `query` | body | `unknown` | no | { filter, sort }: a SearchOrdersQuery (states, a time range, …); a time range wants `sort.sort_field` on the same time. |
| `limit` | body | `integer` | no | 500 by default, at most 1000. |

Yields `{ id: string; location_id: string; customer_id?: string; state?: string; total_money?: { amount?: integer; currency?: string }; line_items?: { uid?: string; name?: string; quantity: string; catalog_object_id?: string }[]; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `query`, sent as `{"filter":{"date_time_filter":{"updated_at":{"start_at":"{since}"}}},"sort":{"sort_field":"UPDATED_AT"}}`.

### `api.orders.get(…)`

`GET /orders/{order_id}` · [docs](<https://developer.squareup.com/reference/square/orders-api/retrieve-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `order_id` | path | `string` | yes |

Returns `{ order: { id: string; location_id: string; customer_id?: string; state?: string; total_money?: { amount?: integer; currency?: string }; line_items?: { uid?: string; name?: string; quantity: string; catalog_object_id?: string }[]; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.locations.list(…)`

`GET /locations` · [docs](<https://developer.squareup.com/reference/square/locations-api/list-locations>)

Returns `{ locations?: { id: string; name?: string; status?: string; type?: string; currency?: string; created_at?: string }[] }`.

### `api.inventoryCounts.list(…)`

`POST /inventory/counts/batch-retrieve` · [docs](<https://developer.squareup.com/reference/square/inventory-api/batch-retrieve-inventory-counts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_ids` | body | `string[]` | no | Only these locations. |
| `catalog_object_ids` | body | `string[]` | no | Only these catalog objects. |
| `updated_after` | body | `string` | no | RFC 3339: only counts calculated after it. |
| `limit` | body | `integer` | no | 1 to 1000. |

Yields `{ catalog_object_id?: string; catalog_object_type?: string; state?: string; location_id?: string; quantity?: string; calculated_at?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_after`.

## Webhook

HMAC-SHA256 of `{url}{body}` (base64) in `x-square-hmacsha256-signature`.
Deduped on body `event_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/square`.
