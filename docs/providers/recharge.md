# Recharge

Generated from [`src/catalogue/recharge.ts`](../../src/catalogue/recharge.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.rechargepayments.com/v2/authentication>
- Import: `import { recharge } from '0-integrations/catalogue/recharge'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.rechargeapps.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-recharge-access-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | A Recharge API token (Tools \& apps \> API tokens; only the store owner sees that page unless they let staff in), with Read access for Store, Customers, Orders, Subscriptions and Products and No access for everything else. With those it reads the store's details; its customers with their names, emails, phone numbers and addresses; its orders and charges, with buyers' emails and addresses; its subscriptions and one-time purchases; its products and collections; and their metafields. It changes nothing. The token's API Client Secret, on its edit page, signs the webhooks it creates. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.rechargepayments.com/v2/customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, at most 250 (50 by default). |
| `email` | query, first page only | `string` | no | The customer with this email address. |
| `phone` | query, first page only | `string` | no | The customer with this phone number, in E.164 form with its country code. |
| `external_customer_id` | query, first page only | `string` | no | The customer with this id in the store's platform; an empty value is refused. |
| `ids` | query, first page only | `string` | no | Customer ids, comma-separated integers. |
| `created_at_min` | query, first page only | `string` | no | Created after this date. |
| `created_at_max` | query, first page only | `string` | no | Created before this date. |
| `updated_at_min` | query, first page only | `string` | no | Updated after this date. |
| `updated_at_max` | query, first page only | `string` | no | Updated before this date. |
| `sort_by` | query, first page only | `string` (`id-asc`, `id-desc`, `updated_at-asc`, `updated_at-desc`, `created_at-asc`, `created_at-desc`) | no | `id-desc` by default. |

Yields `{ id: integer; email?: string; first_name?: string; last_name?: string; phone?: string; subscriptions_active_count?: integer; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://developer.rechargepayments.com/v2/customers>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ customer: { id: integer; email?: string; first_name?: string; last_name?: string; phone?: string; subscriptions_active_count?: integer; created_at?: string; updated_at?: string } }`.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://developer.rechargepayments.com/v2/orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, at most 250 (50 by default). |
| `status` | query, first page only | `string` (`cancelled`, `error`, `pending_charge_status`, `pending_fraud`, `queued`, `skipped`, `success`) | no |  |
| `type` | query, first page only | `string` (`checkout`, `recurring`) | no |  |
| `customer_id` | query, first page only | `string` | no | Orders of this customer. |
| `external_customer_id` | query, first page only | `string` | no | Orders of the customer with this id in the store's platform. |
| `address_id` | query, first page only | `string` | no | Orders for this address. |
| `charge_id` | query, first page only | `string` | no | Orders of this charge. |
| `purchase_item_id` | query, first page only | `string` | no | Orders of this subscription or one-time purchase. |
| `ids` | query, first page only | `string` | no | Order ids, comma-separated integers. |
| `external_order_id` | query, first page only | `string` | no | The order with this id in the store's platform. |
| `external_order_ids` | query, first page only | `string` | no | Orders with these ids in the store's platform, comma-separated, at most 100. |
| `external_order_number` | query, first page only | `integer` | no | The order number in the store's platform. |
| `external_product_ids` | query, first page only | `string` | no | Orders holding any of these product ids, comma-separated. |
| `external_variant_ids` | query, first page only | `string` | no | Orders holding any of these variant ids, comma-separated. |
| `has_external_order` | query, first page only | `string` | no | Orders with or without an `external_order_id`. |
| `is_prepaid` | query, first page only | `boolean` | no | `true`: prepaid orders only; `false` filters nothing. |
| `created_at_min` | query, first page only | `string` | no | Created after this date. |
| `created_at_max` | query, first page only | `string` | no | Created before this date. |
| `updated_at_min` | query, first page only | `string` | no | Updated after this date. |
| `updated_at_max` | query, first page only | `string` | no | Updated before this date. |
| `processed_at_min` | query, first page only | `string` | no | Processed after this date. |
| `processed_at_max` | query, first page only | `string` | no | Processed before this date. |
| `scheduled_at_min` | query, first page only | `string` | no | Scheduled after this date. |
| `scheduled_at_max` | query, first page only | `string` | no | Scheduled before this date. |
| `sort_by` | query, first page only | `string` (`id-asc`, `id-desc`, `updated_at-asc`, `updated_at-desc`, `processed_at-asc`, `processed_at-desc`, `scheduled_at-asc`, `scheduled_at-desc`) | no | `id-desc` by default. |

Yields `{ id: integer; customer?: { id: integer }; status?: string; type?: string; total_price?: string; currency?: string; processed_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://developer.rechargepayments.com/v2/orders>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ order: { id: integer; customer?: { id: integer }; status?: string; type?: string; total_price?: string; currency?: string; processed_at?: string; updated_at?: string } }`.

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://developer.rechargepayments.com/v2/subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, at most 250 (50 by default). |
| `status` | query, first page only | `string` (`active`, `cancelled`, `expired`) | no |  |
| `customer_id` | query, first page only | `string` | no | Subscriptions of this customer. |
| `external_customer_id` | query, first page only | `string` | no | Subscriptions of the customer with this id in the store's platform. |
| `address_id` | query, first page only | `string` | no | Subscriptions for this address; not with `address_ids`. |
| `address_ids` | query, first page only | `string` | no | Subscriptions for these addresses, comma-separated; not with `address_id`. |
| `external_variant_id` | query, first page only | `string` | no | Subscriptions of this variant in the store's platform. |
| `ids` | query, first page only | `string` | no | Subscription ids, comma-separated. |
| `bundles_only` | query, first page only | `boolean` | no | Only subscriptions to a bundle; only `true` is accepted. |
| `created_at_min` | query, first page only | `string` | no | Created after this date. |
| `created_at_max` | query, first page only | `string` | no | Created before this date. |
| `updated_at_min` | query, first page only | `string` | no | Updated after this date. |
| `updated_at_max` | query, first page only | `string` | no | Updated before this date. |
| `sort_by` | query, first page only | `string` (`id-asc`, `id-desc`, `created_at-asc`, `created_at-desc`, `updated_at-asc`, `updated_at-desc`) | no | `id-desc` by default. |

Yields `{ id: integer; customer_id?: integer; status?: string; product_title?: string; price?: string; quantity?: integer; next_charge_scheduled_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://developer.rechargepayments.com/v2/subscriptions>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ subscription: { id: integer; customer_id?: integer; status?: string; product_title?: string; price?: string; quantity?: integer; next_charge_scheduled_at?: string; updated_at?: string } }`.

### `api.products.list(…)`

`GET /products` · [docs](<https://developer.rechargepayments.com/v2/products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, at most 250 (50 by default). |
| `external_product_ids` | query, first page only | `string` | no | Products with these external product ids, comma-separated (`123,223`). |

Yields `{ external_product_id: string; title?: string; brand?: string; vendor?: string; published_at?: string; external_updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.products.get(…)`

`GET /products/{external_product_id}` · [docs](<https://developer.rechargepayments.com/v2/products>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `external_product_id` | path | `string` | yes |

Returns `{ product: { external_product_id: string; title?: string; brand?: string; vendor?: string; published_at?: string; external_updated_at?: string } }`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-recharge-webhook-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/recharge`.
