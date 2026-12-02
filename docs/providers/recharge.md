# Recharge

Generated from [`src/catalogue/recharge.ts`](../../src/catalogue/recharge.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.rechargepayments.com/v2/authentication>
- Id: `recharge`, imported from `0-integrations/catalogue/recharge`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.rechargeapps.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-recharge-access-token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | A Recharge API token (Tools \& apps \> API tokens; only the store owner sees that page unless they let staff in), with Read access for Store, Customers, Orders, Subscriptions and Products and No access for everything else. With those it reads the store's details; its customers with their names, emails, phone numbers and addresses; its orders and charges, with buyers' emails and addresses; its subscriptions and one-time purchases; its products and collections; and their metafields. It changes nothing. The token's API Client Secret, on its edit page, signs the webhooks it creates. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.rechargepayments.com/v2/customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, at most 250 (50 by default). |
| `email` | query, first page only | a string | no | The customer with this email address. |
| `phone` | query, first page only | a string | no | The customer with this phone number, in E.164 form with its country code. |
| `external_customer_id` | query, first page only | a string | no | The customer with this id in the store's platform; an empty value is refused. |
| `ids` | query, first page only | a string | no | Customer ids, comma-separated integers. |
| `created_at_min` | query, first page only | a string | no | Created after this date. |
| `created_at_max` | query, first page only | a string | no | Created before this date. |
| `updated_at_min` | query, first page only | a string | no | Updated after this date. |
| `updated_at_max` | query, first page only | a string | no | Updated before this date. |
| `sort_by` | query, first page only | a string, one of `id-asc`, `id-desc`, `updated_at-asc`, `updated_at-desc`, `created_at-asc`, `created_at-desc` | no | `id-desc` by default. |

Yields each record: an object with `id` (an integer), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (a string), `subscriptions_active_count?` (an integer), `created_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://developer.rechargepayments.com/v2/customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `customer` (an object with `id` (an integer), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (a string), `subscriptions_active_count?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

### `api.orders.list(…)`

`GET /orders` · [docs](<https://developer.rechargepayments.com/v2/orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, at most 250 (50 by default). |
| `status` | query, first page only | a string, one of `cancelled`, `error`, `pending_charge_status`, `pending_fraud`, `queued`, `skipped`, `success` | no |  |
| `type` | query, first page only | a string, one of `checkout`, `recurring` | no |  |
| `customer_id` | query, first page only | a string | no | Orders of this customer. |
| `external_customer_id` | query, first page only | a string | no | Orders of the customer with this id in the store's platform. |
| `address_id` | query, first page only | a string | no | Orders for this address. |
| `charge_id` | query, first page only | a string | no | Orders of this charge. |
| `purchase_item_id` | query, first page only | a string | no | Orders of this subscription or one-time purchase. |
| `ids` | query, first page only | a string | no | Order ids, comma-separated integers. |
| `external_order_id` | query, first page only | a string | no | The order with this id in the store's platform. |
| `external_order_ids` | query, first page only | a string | no | Orders with these ids in the store's platform, comma-separated, at most 100. |
| `external_order_number` | query, first page only | an integer | no | The order number in the store's platform. |
| `external_product_ids` | query, first page only | a string | no | Orders holding any of these product ids, comma-separated. |
| `external_variant_ids` | query, first page only | a string | no | Orders holding any of these variant ids, comma-separated. |
| `has_external_order` | query, first page only | a string | no | Orders with or without an `external_order_id`. |
| `is_prepaid` | query, first page only | a boolean | no | `true`: prepaid orders only; `false` filters nothing. |
| `created_at_min` | query, first page only | a string | no | Created after this date. |
| `created_at_max` | query, first page only | a string | no | Created before this date. |
| `updated_at_min` | query, first page only | a string | no | Updated after this date. |
| `updated_at_max` | query, first page only | a string | no | Updated before this date. |
| `processed_at_min` | query, first page only | a string | no | Processed after this date. |
| `processed_at_max` | query, first page only | a string | no | Processed before this date. |
| `scheduled_at_min` | query, first page only | a string | no | Scheduled after this date. |
| `scheduled_at_max` | query, first page only | a string | no | Scheduled before this date. |
| `sort_by` | query, first page only | a string, one of `id-asc`, `id-desc`, `updated_at-asc`, `updated_at-desc`, `processed_at-asc`, `processed_at-desc`, `scheduled_at-asc`, `scheduled_at-desc` | no | `id-desc` by default. |

Yields each record: an object with `id` (an integer), `customer?` (an object with `id` (an integer)), `status?` (a string), `type?` (a string), `total_price?` (a string), `currency?` (a string), `processed_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://developer.rechargepayments.com/v2/orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `order` (an object with `id` (an integer), `customer?` (an object with `id` (an integer)), `status?` (a string), `type?` (a string), `total_price?` (a string), `currency?` (a string), `processed_at?` (a string), `updated_at?` (a string)).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://developer.rechargepayments.com/v2/subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, at most 250 (50 by default). |
| `status` | query, first page only | a string, one of `active`, `cancelled`, `expired` | no |  |
| `customer_id` | query, first page only | a string | no | Subscriptions of this customer. |
| `external_customer_id` | query, first page only | a string | no | Subscriptions of the customer with this id in the store's platform. |
| `address_id` | query, first page only | a string | no | Subscriptions for this address; not with `address_ids`. |
| `address_ids` | query, first page only | a string | no | Subscriptions for these addresses, comma-separated; not with `address_id`. |
| `external_variant_id` | query, first page only | a string | no | Subscriptions of this variant in the store's platform. |
| `ids` | query, first page only | a string | no | Subscription ids, comma-separated. |
| `bundles_only` | query, first page only | a boolean | no | Only subscriptions to a bundle; only `true` is accepted. |
| `created_at_min` | query, first page only | a string | no | Created after this date. |
| `created_at_max` | query, first page only | a string | no | Created before this date. |
| `updated_at_min` | query, first page only | a string | no | Updated after this date. |
| `updated_at_max` | query, first page only | a string | no | Updated before this date. |
| `sort_by` | query, first page only | a string, one of `id-asc`, `id-desc`, `created_at-asc`, `created_at-desc`, `updated_at-asc`, `updated_at-desc` | no | `id-desc` by default. |

Yields each record: an object with `id` (an integer), `customer_id?` (an integer), `status?` (a string), `product_title?` (a string), `price?` (a string), `quantity?` (an integer), `next_charge_scheduled_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://developer.rechargepayments.com/v2/subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `subscription` (an object with `id` (an integer), `customer_id?` (an integer), `status?` (a string), `product_title?` (a string), `price?` (a string), `quantity?` (an integer), `next_charge_scheduled_at?` (a string), `updated_at?` (a string)).

### `api.products.list(…)`

`GET /products` · [docs](<https://developer.rechargepayments.com/v2/products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, at most 250 (50 by default). |
| `external_product_ids` | query, first page only | a string | no | Products with these external product ids, comma-separated (`123,223`). |

Yields each record: an object with `external_product_id` (a string), `title?` (a string), `brand?` (a string), `vendor?` (a string), `published_at?` (a string), `external_updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.products.get(…)`

`GET /products/{external_product_id}` · [docs](<https://developer.rechargepayments.com/v2/products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_product_id` | path | a string | yes |  |

Returns an object with `product` (an object with `external_product_id` (a string), `title?` (a string), `brand?` (a string), `vendor?` (a string), `published_at?` (a string), `external_updated_at?` (a string)).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-recharge-webhook-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/recharge`.
