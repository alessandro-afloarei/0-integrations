# Loyverse

Generated from [`src/catalogue/loyverse.ts`](../../src/catalogue/loyverse.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `loyverse`, imported from `0-integrations/catalogue/loyverse`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.loyverse.com/docs/
- Base URL: `https://api.loyverse.com/v1.0`

## Sign-in

### OAuth 2

The person consents at `https://api.loyverse.com/oauth/authorize`; the code is exchanged at `https://api.loyverse.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Loyverse account: a personal access token from the Access tokens page under Integrations in your Back Office. Loyverse says it gives unlimited access to the account: besides reading the merchant's details, stores, items, inventory, receipts (with masked card numbers), customers (their names, emails, phones and addresses) and employees (their names, emails and phones), it creates sales receipts and refund receipts, changes inventory levels, uploads and deletes item images, and creates, changes and deletes items, variants, categories, modifiers, customers, discounts, taxes, suppliers, POS devices and webhooks. Loyverse prefers OAuth 2 for an app. |

Before consenting, the person reads: “The grant only reads: the merchant's details, stores, items (with their categories, discounts and modifiers), inventory levels, receipts (with each card payment's masked card number) and customers, with each customer's name, email, phone and address.”

- Scopes asked: `MERCHANT_READ`, `STORES_READ`, `ITEMS_READ`, `INVENTORY_READ`, `RECEIPTS_READ`, `CUSTOMERS_READ`.
- Refresh: a grant with a refresh token is refreshed at `https://api.loyverse.com/oauth/token`.
- Revoke: none declared.

```ts
import { loyverse } from '0-integrations/catalogue/loyverse';

// In integrations({ ... }):
entries: [loyverse],
oauth: { loyverse: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/loyverse; the person starts with a form posted to https://app.example.com/api/integrations/connect/loyverse.
const api = await app.open(loyverse, connectionId, owner);
const answer = await api?.items.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Loyverse account: a personal access token from the Access tokens page under Integrations in your Back Office. Loyverse says it gives unlimited access to the account: besides reading the merchant's details, stores, items, inventory, receipts (with masked card numbers), customers (their names, emails, phones and addresses) and employees (their names, emails and phones), it creates sales receipts and refund receipts, changes inventory levels, uploads and deletes item images, and creates, changes and deletes items, variants, categories, modifiers, customers, discounts, taxes, suppliers, POS devices and webhooks. Loyverse prefers OAuth 2 for an app. |

```ts
import { loyverse } from '0-integrations/catalogue/loyverse';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(loyverse, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/loyverse.
const api = await app.open(loyverse, connectionId, owner);
const answer = await api?.items.list();
```

## Operations

A key ending in `?` may be missing or null.

### `items.list`

`GET /items` · [docs](https://developer.loyverse.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 250, 50 by default. |

Returns an object with `items` (a list, each an object with `id` (a string), `item_name?` (a string), `category_id?` (a string), `created_at?` (a string), `updated_at?` (a string), `deleted_at?` (a string), `variants?` (a list, each an object with `variant_id?` (a string), `sku?` (a string), `default_price?` (a number))).

Paged (`cursor`): a walk reads the records at `items`.

### `items.get`

`GET /items/{item_id}` · [docs](https://developer.loyverse.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `item_id` | path | a string | yes |  |

Returns an object with `id` (a string), `item_name?` (a string), `category_id?` (a string), `created_at?` (a string), `updated_at?` (a string), `deleted_at?` (a string), `variants?` (a list, each an object with `variant_id?` (a string), `sku?` (a string), `default_price?` (a number)), or null when it is not found.

### `receipts.list`

`GET /receipts` · [docs](https://developer.loyverse.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `store_id` | query | a string | no | Only the receipts of this store. |
| `limit` | query | an integer | no | 1 to 250, 50 by default. |

Returns an object with `receipts` (a list, each an object with `receipt_number` (a string), `receipt_type?` (a string), `store_id?` (a string), `customer_id?` (a string), `total_money?` (a number), `created_at?` (a string), `updated_at?` (a string), `line_items?` (a list, each an object with `item_id?` (a string), `variant_id?` (a string), `item_name?` (a string), `quantity?` (a number), `total_money?` (a number))).

Paged (`cursor`): a walk reads the records at `receipts`.

### `receipts.get`

`GET /receipts/{receipt_number}` · [docs](https://developer.loyverse.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `receipt_number` | path | a string | yes |  |

Returns an object with `receipt_number` (a string), `receipt_type?` (a string), `store_id?` (a string), `customer_id?` (a string), `total_money?` (a number), `created_at?` (a string), `updated_at?` (a string), `line_items?` (a list, each an object with `item_id?` (a string), `variant_id?` (a string), `item_name?` (a string), `quantity?` (a number), `total_money?` (a number)), or null when it is not found.

### `customers.list`

`GET /customers` · [docs](https://developer.loyverse.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 250, 50 by default. |

Returns an object with `customers` (a list, each an object with `id` (a string), `name?` (a string), `email?` (a string), `phone_number?` (a string), `address?` (a string), `city?` (a string), `postal_code?` (a string), `country_code?` (a string)).

Paged (`cursor`): a walk reads the records at `customers`.

### `customers.get`

`GET /customers/{customer_id}` · [docs](https://developer.loyverse.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `phone_number?` (a string), `address?` (a string), `city?` (a string), `postal_code?` (a string), `country_code?` (a string), or null when it is not found.

### `stores.list`

`GET /stores` · [docs](https://developer.loyverse.com/docs/)

Returns an object with `stores` (a list, each an object with `id` (a string), `name?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `inventoryLevels.list`

`GET /inventory` · [docs](https://developer.loyverse.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `store_ids` | query | a string | no | A comma-separated list of store ids. |
| `limit` | query | an integer | no | 1 to 250, 50 by default. |

Returns an object with `inventory_levels` (a list, each an object with `variant_id?` (a string), `store_id?` (a string), `in_stock?` (a number), `updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `inventory_levels`.

## Webhook

HMAC-SHA1 of the raw body, hex, in the `x-loyverse-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/loyverse` once `webhooks: { secrets: { loyverse: secret } }` holds the secret.
