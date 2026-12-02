# Stripe

Generated from [`src/catalogue/stripe.ts`](../../src/catalogue/stripe.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `stripe`, imported from `0-integrations/catalogue/stripe`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.stripe.com/api/authentication
- Base URL: `https://api.stripe.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `secretKey` | Secret key | the person, secret |  |  | A restricted key (rk_…) with Read on Balance, which sign-in reads; Write on Customers and Invoices and Read on Charges and Refunds, Subscriptions and Products for the declared calls. Write on Invoices also lets the key finalize, send and pay an invoice, which the entry does not declare. Stripe recommends it over a secret key (sk_…). |

```ts
import { stripe } from '0-integrations/catalogue/stripe';

// In integrations({ ... }):
entries: [stripe],

// The person's form posts { secret: { secretKey } } to https://app.example.com/api/integrations/connect/stripe.
const api = await app.open(stripe, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://docs.stripe.com/api/customers/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Only the customers with this exact email (case-sensitive). |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `email?` (a string), `phone?` (a string), `description?` (a string), `address?` (an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `state?` (a string), `postal_code?` (a string), `country?` (a string)), `created?` (an integer)).

Paged (`last`): a walk reads the records at `data`.

### `customers.get`

`GET /customers/{id}` · [docs](https://docs.stripe.com/api/customers/retrieve)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `phone?` (a string), `description?` (a string), `address?` (an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `state?` (a string), `postal_code?` (a string), `country?` (a string)), `created?` (an integer).

### `customers.create`

`POST /customers` · [docs](https://docs.stripe.com/api/customers/create)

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

### `customers.update`

`POST /customers/{id}` · [docs](https://docs.stripe.com/api/customers/update)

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

### `invoices.list`

`GET /invoices` · [docs](https://docs.stripe.com/api/invoices/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | query | a string | no | Only those of this customer ID. |
| `status` | query | a string, one of `draft`, `open`, `paid`, `uncollectible`, `void` | no |  |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `customer?` (a string), `status?` (a string), `number?` (a string), `currency?` (a string), `total?` (an integer), `hosted_invoice_url?` (a string), `created?` (an integer)).

Paged (`last`): a walk reads the records at `data`.

### `invoices.get`

`GET /invoices/{id}` · [docs](https://docs.stripe.com/api/invoices/retrieve)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `customer?` (a string), `status?` (a string), `number?` (a string), `currency?` (a string), `total?` (an integer), `hosted_invoice_url?` (a string), `created?` (an integer).

### `invoices.create`

`POST /invoices` · [docs](https://docs.stripe.com/api/invoices/create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | form | a string | yes | The ID of the customer to bill. |
| `auto_advance` | form | `false` | yes |  |
| `currency` | form | a string | no | The customer's currency by default. |
| `description` | form | a string | no |  |

Returns an object with `id` (a string), `customer?` (a string), `status?` (a string), `number?` (a string), `currency?` (a string), `total?` (an integer), `hosted_invoice_url?` (a string), `created?` (an integer).

### `charges.list`

`GET /charges` · [docs](https://docs.stripe.com/api/charges/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | query | a string | no | Only those of this customer ID. |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `status?` (a string), `paid?` (a boolean), `customer?` (a string), `description?` (a string), `created?` (an integer)).

Paged (`last`): a walk reads the records at `data`.

### `charges.get`

`GET /charges/{id}` · [docs](https://docs.stripe.com/api/charges/retrieve)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `status?` (a string), `paid?` (a boolean), `customer?` (a string), `description?` (a string), `created?` (an integer).

### `subscriptions.list`

`GET /subscriptions` · [docs](https://docs.stripe.com/api/subscriptions/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | query | a string | no | Only those of this customer ID. |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |
| `status` | query | a string, one of `active`, `all`, `canceled`, `ended`, `incomplete`, `incomplete_expired`, `past_due`, `paused`, `trialing`, `unpaid` | no | Those not canceled by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `customer?` (a string), `status?` (a string), `currency?` (a string), `cancel_at_period_end?` (a boolean), `start_date?` (an integer), `created?` (an integer)).

Paged (`last`): a walk reads the records at `data`.

### `subscriptions.get`

`GET /subscriptions/{id}` · [docs](https://docs.stripe.com/api/subscriptions/retrieve)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `customer?` (a string), `status?` (a string), `currency?` (a string), `cancel_at_period_end?` (a boolean), `start_date?` (an integer), `created?` (an integer).

### `products.list`

`GET /products` · [docs](https://docs.stripe.com/api/products/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `active` | query | a boolean | no |  |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `active?` (a boolean), `description?` (a string), `default_price?` (a string), `created?` (an integer), `updated?` (an integer)).

Paged (`last`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `stripe-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/stripe` once `webhooks: { secrets: { stripe: secret } }` holds the secret.
