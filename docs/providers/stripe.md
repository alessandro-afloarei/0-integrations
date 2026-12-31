# Stripe

Generated from [`src/catalogue/stripe.ts`](../../src/catalogue/stripe.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.stripe.com/api/authentication>
- Import: `import { stripe } from '0-integrations/catalogue/stripe'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.stripe.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `secretKey` | Secret key | the user, secret | A restricted key (rk\_…) with Read on Balance, which sign-in reads; Write on Customers and Invoices and Read on Charges and Refunds, Subscriptions and Products for the declared calls. Write on Invoices also lets the key finalize, send and pay an invoice, which the entry does not declare. Stripe recommends it over a secret key (sk\_…). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.stripe.com/api/customers/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Only the customers with this exact email (case-sensitive). |
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |

Yields `{ id: string; name?: string; email?: string; phone?: string; description?: string; address?: { line1?: string; line2?: string; city?: string; state?: string; postal_code?: string; country?: string }; created?: integer }`.

Paged (`last`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://docs.stripe.com/api/customers/retrieve>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name?: string; email?: string; phone?: string; description?: string; address?: { line1?: string; line2?: string; city?: string; state?: string; postal_code?: string; country?: string }; created?: integer }`.

### `api.customers.create(…)`

`POST /customers` · [docs](<https://docs.stripe.com/api/customers/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | form | `string` | no |  |
| `email` | form | `string` | no |  |
| `phone` | form | `string` | no |  |
| `description` | form | `string` | no |  |
| `address[line1]` | form | `string` | no |  |
| `address[line2]` | form | `string` | no |  |
| `address[city]` | form | `string` | no |  |
| `address[state]` | form | `string` | no |  |
| `address[postal_code]` | form | `string` | no |  |
| `address[country]` | form | `string` | no | A two-letter country code for tax features. |

Returns `{ id: string; name?: string; email?: string; phone?: string; description?: string; address?: { line1?: string; line2?: string; city?: string; state?: string; postal_code?: string; country?: string }; created?: integer }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 255 characters, sent as `idempotency-key`.

### `api.customers.update(…)`

`POST /customers/{id}` · [docs](<https://docs.stripe.com/api/customers/update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `name` | form | `string` | no |  |
| `email` | form | `string` | no |  |
| `phone` | form | `string` | no |  |
| `description` | form | `string` | no |  |
| `address[line1]` | form | `string` | no |  |
| `address[line2]` | form | `string` | no |  |
| `address[city]` | form | `string` | no |  |
| `address[state]` | form | `string` | no |  |
| `address[postal_code]` | form | `string` | no |  |
| `address[country]` | form | `string` | no | A two-letter country code for tax features. |

Returns `{ id: string; name?: string; email?: string; phone?: string; description?: string; address?: { line1?: string; line2?: string; city?: string; state?: string; postal_code?: string; country?: string }; created?: integer }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 255 characters, sent as `idempotency-key`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://docs.stripe.com/api/invoices/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | query | `string` | no | Only those of this customer ID. |
| `status` | query | `string` (`draft`, `open`, `paid`, `uncollectible`, `void`) | no |  |
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |

Yields `{ id: string; customer?: string; status?: string; number?: string; currency?: string; total?: integer; hosted_invoice_url?: string; created?: integer }`.

Paged (`last`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{id}` · [docs](<https://docs.stripe.com/api/invoices/retrieve>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; customer?: string; status?: string; number?: string; currency?: string; total?: integer; hosted_invoice_url?: string; created?: integer }`.

### `api.invoices.create(…)`

`POST /invoices` · [docs](<https://docs.stripe.com/api/invoices/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | form | `string` | yes | The ID of the customer to bill. |
| `auto_advance` | form | `false` | yes |  |
| `currency` | form | `string` | no | The customer's currency by default. |
| `description` | form | `string` | no |  |

Returns `{ id: string; customer?: string; status?: string; number?: string; currency?: string; total?: integer; hosted_invoice_url?: string; created?: integer }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 255 characters, sent as `idempotency-key`.

### `api.charges.list(…)`

`GET /charges` · [docs](<https://docs.stripe.com/api/charges/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | query | `string` | no | Only those of this customer ID. |
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |

Yields `{ id: string; amount?: integer; currency?: string; status?: string; paid?: boolean; customer?: string; description?: string; created?: integer }`.

Paged (`last`), read with `for await`.

### `api.charges.get(…)`

`GET /charges/{id}` · [docs](<https://docs.stripe.com/api/charges/retrieve>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; amount?: integer; currency?: string; status?: string; paid?: boolean; customer?: string; description?: string; created?: integer }`.

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://docs.stripe.com/api/subscriptions/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | query | `string` | no | Only those of this customer ID. |
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |
| `status` | query | `string` (`active`, `all`, `canceled`, `ended`, `incomplete`, `incomplete_expired`, `past_due`, `paused`, `trialing`, `unpaid`) | no | Those not canceled by default. |

Yields `{ id: string; customer?: string; status?: string; currency?: string; cancel_at_period_end?: boolean; start_date?: integer; created?: integer }`.

Paged (`last`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://docs.stripe.com/api/subscriptions/retrieve>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; customer?: string; status?: string; currency?: string; cancel_at_period_end?: boolean; start_date?: integer; created?: integer }`.

### `api.products.list(…)`

`GET /products` · [docs](<https://docs.stripe.com/api/products/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `active` | query | `boolean` | no |  |
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |

Yields `{ id: string; name?: string; active?: boolean; description?: string; default_price?: string; created?: integer; updated?: integer }`.

Paged (`last`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `stripe-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/stripe`.
