# Maxio Advanced Billing

Generated from [`src/catalogue/maxio.ts`](../../src/catalogue/maxio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.maxio.com/http/getting-started/authentication>
- Id: `maxio`, imported from `0-integrations/catalogue/maxio`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{apiKey}` and password `X`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Site host | the person |  |  | Your site's API host: \<subdomain\>.chargify.com, or \<site\>.ebilling.maxio.com if your account is hosted in the EU. |
| `apiKey` | API key | the person, secret |  |  | An API key of the site, from Config, Integrations, API Keys. It reaches that site only. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/customers/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default (50 for customers), at most 200. |
| `q` | query | a string | no | A search: an email, an ID, a reference or an organization. |

Yields each record: an object with `customer` (an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `organization?` (a string), `reference?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/customers/read-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `customer` (an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `organization?` (a string), `reference?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `api.customers.create(…)`

`POST /customers.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/customers/create-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | body | an object with `first_name` (a string), `last_name` (a string), `email` (a string), `organization?` (a string), `reference?` (a string), `phone?` (a string), `address?` (a string), `address_2?` (a string), `city?` (a string), `state?` (a string), `zip?` (a string), `country?` (a string) | yes |  |

Returns an object with `customer` (an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `organization?` (a string), `reference?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `api.invoices.list(…)`

`GET /invoices.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/invoices/list-invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default (50 for customers), at most 200. |
| `subscription_id` | query | an integer | no |  |

Yields each record: an object with `uid` (a string), `number?` (a string), `status?` (a string), `customer_id?` (an integer), `subscription_id?` (an integer), `currency?` (a string), `total_amount?` (a string), `due_date?` (a string).

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{uid}.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/invoices/read-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uid` | path | a string | yes | The invoice uid (inv\_…), not its number. |

Returns an object with `uid` (a string), `number?` (a string), `status?` (a string), `customer_id?` (an integer), `subscription_id?` (an integer), `currency?` (a string), `total_amount?` (a string), `due_date?` (a string).

### `api.invoices.create(…)`

`POST /subscriptions/{subscription_id}/invoices.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/invoices/create-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | an integer | yes |  |
| `invoice` | body | an object with `status` (`draft`), `line_items?` (a list, each an object with `title` (a string), `quantity` (a number), `unit_price` (a string), `description?` (a string)), `memo?` (a string), `net_terms?` (an integer) | yes | Each line item, at a minimum, must include a title, a quantity and a unit price. |

Returns an object with `invoice` (an object with `uid` (a string), `number?` (a string), `status?` (a string), `customer_id?` (an integer), `subscription_id?` (an integer), `currency?` (a string), `total_amount?` (a string), `due_date?` (a string)).

### `api.subscriptions.list(…)`

`GET /subscriptions.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/subscriptions/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default (50 for customers), at most 200. |
| `customer_id` | query | an integer | no |  |

Yields each record: an object with `subscription` (an object with `id` (an integer), `state?` (a string), `customer?` (an object with `id?` (an integer)), `product?` (an object with `id?` (an integer), `name?` (a string)), `current_period_ends_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/subscriptions/read-subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | an integer | yes |  |

Returns an object with `subscription` (an object with `id` (an integer), `state?` (a string), `customer?` (an object with `id?` (an integer)), `product?` (an object with `id?` (an integer), `name?` (a string)), `current_period_ends_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `api.products.list(…)`

`GET /products.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/products/list-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default (50 for customers), at most 200. |

Yields each record: an object with `product` (an object with `id` (an integer), `name?` (a string), `handle?` (a string), `description?` (a string), `price_in_cents?` (an integer), `interval?` (an integer), `interval_unit?` (a string), `created_at?` (a string)).

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-chargify-webhook-signature-hmac-sha-256` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/maxio`.
