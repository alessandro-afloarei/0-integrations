# Stripe

Generated from [`src/catalogue/stripe.ts`](../../src/catalogue/stripe.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.stripe.com/api/authentication>
- Id: `stripe`, imported from `0-integrations/catalogue/stripe`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.stripe.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `secretKey` | Secret key | the person, secret |  |  | A restricted key (rk\_…) with Read on Balance, which sign-in reads; Write on Customers and Invoices and Read on Charges and Refunds, Subscriptions and Products for the declared calls. Write on Invoices also lets the key finalize, send and pay an invoice, which the entry does not declare. Stripe recommends it over a secret key (sk\_…). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.stripe.com/api/customers/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Only the customers with this exact email (case-sensitive). |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `email?` (a string), `phone?` (a string), `description?` (a string), `address?` (an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `state?` (a string), `postal_code?` (a string), `country?` (a string)), `created?` (an integer).

Paged (`last`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://docs.stripe.com/api/customers/retrieve>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `phone?` (a string), `description?` (a string), `address?` (an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `state?` (a string), `postal_code?` (a string), `country?` (a string)), `created?` (an integer).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://docs.stripe.com/api/customers/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | form | a string | no |  |
| `email` | form | a string | no |  |
| `phone` | form | a string | no |  |
| `description` | form | a string | no |  |
| `address[line1]` | form | a string | no |  |
| `address[line2]` | form | a string | no |  |
| `address[city]` | form | a string | no |  |
| `address[state]` | form | a string | no |  |
| `address[postal_code]` | form | a string | no |  |
| `address[country]` | form | a string | no | A two-letter country code for tax features. |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `phone?` (a string), `description?` (a string), `address?` (an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `state?` (a string), `postal_code?` (a string), `country?` (a string)), `created?` (an integer).

### `api.customers.update(…)`

`POST /customers/{id}` · [docs](<https://docs.stripe.com/api/customers/update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `name` | form | a string | no |  |
| `email` | form | a string | no |  |
| `phone` | form | a string | no |  |
| `description` | form | a string | no |  |
| `address[line1]` | form | a string | no |  |
| `address[line2]` | form | a string | no |  |
| `address[city]` | form | a string | no |  |
| `address[state]` | form | a string | no |  |
| `address[postal_code]` | form | a string | no |  |
| `address[country]` | form | a string | no | A two-letter country code for tax features. |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `phone?` (a string), `description?` (a string), `address?` (an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `state?` (a string), `postal_code?` (a string), `country?` (a string)), `created?` (an integer).

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://docs.stripe.com/api/invoices/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | query | a string | no | Only those of this customer ID. |
| `status` | query | a string, one of `draft`, `open`, `paid`, `uncollectible`, `void` | no |  |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Yields each record: an object with `id` (a string), `customer?` (a string), `status?` (a string), `number?` (a string), `currency?` (a string), `total?` (an integer), `hosted_invoice_url?` (a string), `created?` (an integer).

Paged (`last`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{id}` · [docs](<https://docs.stripe.com/api/invoices/retrieve>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `customer?` (a string), `status?` (a string), `number?` (a string), `currency?` (a string), `total?` (an integer), `hosted_invoice_url?` (a string), `created?` (an integer).

### `api.invoices.create(…)`

`POST /invoices` · [docs](<https://docs.stripe.com/api/invoices/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | form | a string | yes | The ID of the customer to bill. |
| `auto_advance` | form | `false` | yes |  |
| `currency` | form | a string | no | The customer's currency by default. |
| `description` | form | a string | no |  |

Returns an object with `id` (a string), `customer?` (a string), `status?` (a string), `number?` (a string), `currency?` (a string), `total?` (an integer), `hosted_invoice_url?` (a string), `created?` (an integer).

### `api.charges.list(…)`

`GET /charges` · [docs](<https://docs.stripe.com/api/charges/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | query | a string | no | Only those of this customer ID. |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Yields each record: an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `status?` (a string), `paid?` (a boolean), `customer?` (a string), `description?` (a string), `created?` (an integer).

Paged (`last`), read with `for await`.

### `api.charges.get(…)`

`GET /charges/{id}` · [docs](<https://docs.stripe.com/api/charges/retrieve>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `status?` (a string), `paid?` (a boolean), `customer?` (a string), `description?` (a string), `created?` (an integer).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://docs.stripe.com/api/subscriptions/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | query | a string | no | Only those of this customer ID. |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |
| `status` | query | a string, one of `active`, `all`, `canceled`, `ended`, `incomplete`, `incomplete_expired`, `past_due`, `paused`, `trialing`, `unpaid` | no | Those not canceled by default. |

Yields each record: an object with `id` (a string), `customer?` (a string), `status?` (a string), `currency?` (a string), `cancel_at_period_end?` (a boolean), `start_date?` (an integer), `created?` (an integer).

Paged (`last`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://docs.stripe.com/api/subscriptions/retrieve>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `customer?` (a string), `status?` (a string), `currency?` (a string), `cancel_at_period_end?` (a boolean), `start_date?` (an integer), `created?` (an integer).

### `api.products.list(…)`

`GET /products` · [docs](<https://docs.stripe.com/api/products/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `active` | query | a boolean | no |  |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `active?` (a boolean), `description?` (a string), `default_price?` (a string), `created?` (an integer), `updated?` (an integer).

Paged (`last`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `stripe-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/stripe`.
