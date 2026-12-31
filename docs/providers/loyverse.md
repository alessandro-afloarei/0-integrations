# Loyverse

Generated from [`src/catalogue/loyverse.ts`](../../src/catalogue/loyverse.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.loyverse.com/docs/>
- Import: `import { loyverse } from '0-integrations/catalogue/loyverse'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.loyverse.com/v1.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.loyverse` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.loyverse.com/oauth/authorize`; the code is exchanged at `https://api.loyverse.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “The grant only reads: the merchant's details, stores, items (with their categories, discounts and modifiers), inventory levels, receipts (with each card payment's masked card number) and customers, with each customer's name, email, phone and address.”

- Redirect URI: `<baseUrl>/callback/loyverse`.
- Scopes: `MERCHANT_READ`, `STORES_READ`, `ITEMS_READ`, `INVENTORY_READ`, `RECEIPTS_READ`, `CUSTOMERS_READ`.
- Refresh: `https://api.loyverse.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(loyverse, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For your own Loyverse account: a personal access token from the Access tokens page under Integrations in your Back Office. Loyverse says it gives unlimited access to the account: besides reading the merchant's details, stores, items, inventory, receipts (with masked card numbers), customers (their names, emails, phones and addresses) and employees (their names, emails and phones), it creates sales receipts and refund receipts, changes inventory levels, uploads and deletes item images, and creates, changes and deletes items, variants, categories, modifiers, customers, discounts, taxes, suppliers, POS devices and webhooks. Loyverse prefers OAuth 2 for an app. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.items.list(…)`

`GET /items` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `updated_at_min` | query | `string` | no | ISO 8601, as 2020-03-30T18:30:00.000Z: only what was updated after it. |
| `limit` | query | `integer` | no | 1 to 250, 50 by default. |

Yields `{ id: string; item_name?: string; category_id?: string; created_at?: string; updated_at?: string; deleted_at?: string; variants?: { variant_id?: string; sku?: string; default_price?: number }[] }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at_min`.

### `api.items.get(…)`

`GET /items/{item_id}` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `item_id` | path | `string` | yes |

Returns `{ id: string; item_name?: string; category_id?: string; created_at?: string; updated_at?: string; deleted_at?: string; variants?: { variant_id?: string; sku?: string; default_price?: number }[] }` (or `null` on 404).

### `api.receipts.list(…)`

`GET /receipts` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `store_id` | query | `string` | no | Only the receipts of this store. |
| `updated_at_min` | query | `string` | no | ISO 8601, as 2020-03-30T18:30:00.000Z: only what was updated after it. |
| `limit` | query | `integer` | no | 1 to 250, 50 by default. |

Yields `{ receipt_number: string; receipt_type?: string; store_id?: string; customer_id?: string; total_money?: number; created_at?: string; updated_at?: string; line_items?: { item_id?: string; variant_id?: string; item_name?: string; quantity?: number; total_money?: number }[] }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at_min`.

### `api.receipts.get(…)`

`GET /receipts/{receipt_number}` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `receipt_number` | path | `string` | yes |

Returns `{ receipt_number: string; receipt_type?: string; store_id?: string; customer_id?: string; total_money?: number; created_at?: string; updated_at?: string; line_items?: { item_id?: string; variant_id?: string; item_name?: string; quantity?: number; total_money?: number }[] }` (or `null` on 404).

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `updated_at_min` | query | `string` | no | ISO 8601, as 2020-03-30T18:30:00.000Z: only what was updated after it. |
| `limit` | query | `integer` | no | 1 to 250, 50 by default. |

Yields `{ id: string; name?: string; email?: string; phone_number?: string; address?: string; city?: string; postal_code?: string; country_code?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at_min`.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer_id` | path | `string` | yes |

Returns `{ id: string; name?: string; email?: string; phone_number?: string; address?: string; city?: string; postal_code?: string; country_code?: string }` (or `null` on 404).

### `api.stores.list(…)`

`GET /stores` · [docs](<https://developer.loyverse.com/docs/>)

Returns `{ stores: { id: string; name?: string; created_at?: string; updated_at?: string }[] }`.

### `api.inventoryLevels.list(…)`

`GET /inventory` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `store_ids` | query | `string` | no | A comma-separated list of store ids. |
| `updated_at_min` | query | `string` | no | ISO 8601, as 2020-03-30T18:30:00.000Z: only what was updated after it. |
| `limit` | query | `integer` | no | 1 to 250, 50 by default. |

Yields `{ variant_id?: string; store_id?: string; in_stock?: number; updated_at?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at_min`.

## Webhook

HMAC-SHA1 of the raw body (hex) in `x-loyverse-signature`.

Webhook endpoint: `<baseUrl>/webhooks/loyverse`.
