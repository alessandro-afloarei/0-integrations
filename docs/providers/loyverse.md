# Loyverse

Generated from [`src/catalogue/loyverse.ts`](../../src/catalogue/loyverse.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.loyverse.com/docs/>
- Id: `loyverse`, imported from `0-integrations/catalogue/loyverse`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.loyverse.com/v1.0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.loyverse` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.loyverse.com/oauth/authorize`; the code is exchanged at `https://api.loyverse.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “The grant only reads: the merchant's details, stores, items (with their categories, discounts and modifiers), inventory levels, receipts (with each card payment's masked card number) and customers, with each customer's name, email, phone and address.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/loyverse`.
- Scopes asked: `MERCHANT_READ`, `STORES_READ`, `ITEMS_READ`, `INVENTORY_READ`, `RECEIPTS_READ`, `CUSTOMERS_READ`.
- Refresh: a grant with a refresh token is refreshed at `https://api.loyverse.com/oauth/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(loyverse, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Loyverse account: a personal access token from the Access tokens page under Integrations in your Back Office. Loyverse says it gives unlimited access to the account: besides reading the merchant's details, stores, items, inventory, receipts (with masked card numbers), customers (their names, emails, phones and addresses) and employees (their names, emails and phones), it creates sales receipts and refund receipts, changes inventory levels, uploads and deletes item images, and creates, changes and deletes items, variants, categories, modifiers, customers, discounts, taxes, suppliers, POS devices and webhooks. Loyverse prefers OAuth 2 for an app. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.items.list(…)`

`GET /items` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 250, 50 by default. |

Yields each record: an object with `id` (a string), `item_name?` (a string), `category_id?` (a string), `created_at?` (a string), `updated_at?` (a string), `deleted_at?` (a string), `variants?` (a list, each an object with `variant_id?` (a string), `sku?` (a string), `default_price?` (a number)).

Paged (`cursor`), read with `for await`.

### `api.items.get(…)`

`GET /items/{item_id}` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `item_id` | path | a string | yes |  |

Returns an object with `id` (a string), `item_name?` (a string), `category_id?` (a string), `created_at?` (a string), `updated_at?` (a string), `deleted_at?` (a string), `variants?` (a list, each an object with `variant_id?` (a string), `sku?` (a string), `default_price?` (a number)), or `null` when it is not found.

### `api.receipts.list(…)`

`GET /receipts` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `store_id` | query | a string | no | Only the receipts of this store. |
| `limit` | query | an integer | no | 1 to 250, 50 by default. |

Yields each record: an object with `receipt_number` (a string), `receipt_type?` (a string), `store_id?` (a string), `customer_id?` (a string), `total_money?` (a number), `created_at?` (a string), `updated_at?` (a string), `line_items?` (a list, each an object with `item_id?` (a string), `variant_id?` (a string), `item_name?` (a string), `quantity?` (a number), `total_money?` (a number)).

Paged (`cursor`), read with `for await`.

### `api.receipts.get(…)`

`GET /receipts/{receipt_number}` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `receipt_number` | path | a string | yes |  |

Returns an object with `receipt_number` (a string), `receipt_type?` (a string), `store_id?` (a string), `customer_id?` (a string), `total_money?` (a number), `created_at?` (a string), `updated_at?` (a string), `line_items?` (a list, each an object with `item_id?` (a string), `variant_id?` (a string), `item_name?` (a string), `quantity?` (a number), `total_money?` (a number)), or `null` when it is not found.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 250, 50 by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `email?` (a string), `phone_number?` (a string), `address?` (a string), `city?` (a string), `postal_code?` (a string), `country_code?` (a string).

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `phone_number?` (a string), `address?` (a string), `city?` (a string), `postal_code?` (a string), `country_code?` (a string), or `null` when it is not found.

### `api.stores.list(…)`

`GET /stores` · [docs](<https://developer.loyverse.com/docs/>)

Returns an object with `stores` (a list, each an object with `id` (a string), `name?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `api.inventoryLevels.list(…)`

`GET /inventory` · [docs](<https://developer.loyverse.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `store_ids` | query | a string | no | A comma-separated list of store ids. |
| `limit` | query | an integer | no | 1 to 250, 50 by default. |

Yields each record: an object with `variant_id?` (a string), `store_id?` (a string), `in_stock?` (a number), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA1 of the raw body, hex, in the `x-loyverse-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/loyverse`.
