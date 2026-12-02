# Maxio Advanced Billing

Generated from [`src/catalogue/maxio.ts`](../../src/catalogue/maxio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `maxio`, imported from `0-integrations/catalogue/maxio`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.maxio.com/http/getting-started/authentication
- Base URL: `https://{host}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Site host | the person |  |  | Your site's API host: <subdomain>.chargify.com, or <site>.ebilling.maxio.com if your account is hosted in the EU. |
| `apiKey` | API key | the person, secret |  |  | An API key of the site, from Config, Integrations, API Keys. It reaches that site only. |

```ts
import { maxio } from '0-integrations/catalogue/maxio';

// In integrations({ ... }):
entries: [maxio],

// The person's form posts { secret: { apiKey }, values: { host } } to https://app.example.com/api/integrations/connect/maxio.
const api = await app.open(maxio, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers.json` · [docs](https://developers.maxio.com/http/advanced-billing-api/api-endpoints/customers/list-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default (50 for customers), at most 200. |
| `q` | query | a string | no | A search: an email, an ID, a reference or an organization. |

Returns a list, each an object with `customer` (an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `organization?` (a string), `reference?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads each answer.

### `customers.get`

`GET /customers/{id}.json` · [docs](https://developers.maxio.com/http/advanced-billing-api/api-endpoints/customers/read-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `customer` (an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `organization?` (a string), `reference?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `customers.create`

`POST /customers.json` · [docs](https://developers.maxio.com/http/advanced-billing-api/api-endpoints/customers/create-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | body | an object with `first_name` (a string), `last_name` (a string), `email` (a string), `organization?` (a string), `reference?` (a string), `phone?` (a string), `address?` (a string), `address_2?` (a string), `city?` (a string), `state?` (a string), `zip?` (a string), `country?` (a string) | yes |  |

Returns an object with `customer` (an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `organization?` (a string), `reference?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `invoices.list`

`GET /invoices.json` · [docs](https://developers.maxio.com/http/advanced-billing-api/api-endpoints/invoices/list-invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default (50 for customers), at most 200. |
| `subscription_id` | query | an integer | no |  |

Returns an object with `invoices` (a list, each an object with `uid` (a string), `number?` (a string), `status?` (a string), `customer_id?` (an integer), `subscription_id?` (an integer), `currency?` (a string), `total_amount?` (a string), `due_date?` (a string)).

Paged (`page`): a walk reads the records at `invoices`.

### `invoices.get`

`GET /invoices/{uid}.json` · [docs](https://developers.maxio.com/http/advanced-billing-api/api-endpoints/invoices/read-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uid` | path | a string | yes | The invoice uid (inv_…), not its number. |

Returns an object with `uid` (a string), `number?` (a string), `status?` (a string), `customer_id?` (an integer), `subscription_id?` (an integer), `currency?` (a string), `total_amount?` (a string), `due_date?` (a string).

### `invoices.create`

`POST /subscriptions/{subscription_id}/invoices.json` · [docs](https://developers.maxio.com/http/advanced-billing-api/api-endpoints/invoices/create-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | an integer | yes |  |
| `invoice` | body | an object with `status` (`draft`), `line_items?` (a list, each an object with `title` (a string), `quantity` (a number), `unit_price` (a string), `description?` (a string)), `memo?` (a string), `net_terms?` (an integer) | yes | Each line item, at a minimum, must include a title, a quantity and a unit price. |

Returns an object with `invoice` (an object with `uid` (a string), `number?` (a string), `status?` (a string), `customer_id?` (an integer), `subscription_id?` (an integer), `currency?` (a string), `total_amount?` (a string), `due_date?` (a string)).

### `subscriptions.list`

`GET /subscriptions.json` · [docs](https://developers.maxio.com/http/advanced-billing-api/api-endpoints/subscriptions/list-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default (50 for customers), at most 200. |
| `customer_id` | query | an integer | no |  |

Returns a list, each an object with `subscription` (an object with `id` (an integer), `state?` (a string), `customer?` (an object with `id?` (an integer)), `product?` (an object with `id?` (an integer), `name?` (a string)), `current_period_ends_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads each answer.

### `subscriptions.get`

`GET /subscriptions/{subscription_id}.json` · [docs](https://developers.maxio.com/http/advanced-billing-api/api-endpoints/subscriptions/read-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | an integer | yes |  |

Returns an object with `subscription` (an object with `id` (an integer), `state?` (a string), `customer?` (an object with `id?` (an integer)), `product?` (an object with `id?` (an integer), `name?` (a string)), `current_period_ends_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `products.list`

`GET /products.json` · [docs](https://developers.maxio.com/http/advanced-billing-api/api-endpoints/products/list-products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default (50 for customers), at most 200. |

Returns a list, each an object with `product` (an object with `id` (an integer), `name?` (a string), `handle?` (a string), `description?` (a string), `price_in_cents?` (an integer), `interval?` (an integer), `interval_unit?` (a string), `created_at?` (a string)).

Paged (`page`): a walk reads each answer.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-chargify-webhook-signature-hmac-sha-256` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/maxio` once `webhooks: { secrets: { maxio: secret } }` holds the secret.
