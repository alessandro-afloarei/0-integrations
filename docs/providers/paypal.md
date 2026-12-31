# PayPal

Generated from [`src/catalogue/paypal.ts`](../../src/catalogue/paypal.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.paypal.com/api/rest/authentication/>
- Import: `import { paypal } from '0-integrations/catalogue/paypal'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://{apiHost}/v1/oauth2/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the user | `api-m.paypal.com` | `api-m.paypal.com`, `api-m.sandbox.paypal.com` | Live, or the sandbox for testing. |
| `clientId` | Client ID | the user |  |  |  |
| `clientSecret` | Secret | the user, secret |  |  | Your own app's secret, for your own PayPal account: to use the API on behalf of other merchants, PayPal asks you to be part of its partner network. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.invoices.list(…)`

`GET /v2/invoicing/invoices` · [docs](<https://developer.paypal.com/api/invoicing/v2/invoices-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `integer` | no | 1 to 100, 20 by default. |

Yields `{ id: string; status?: string; detail?: { invoice_number?: string; invoice_date?: string; currency_code?: string; reference?: string }; amount?: { currency_code?: string; value?: string }; due_amount?: { currency_code?: string; value?: string } }`.

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /v2/invoicing/invoices/{invoice_id}` · [docs](<https://developer.paypal.com/api/invoicing/v2/invoices-get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoice_id` | path | `string` | yes |

Returns `{ id: string; status?: string; detail?: { invoice_number?: string; invoice_date?: string; currency_code?: string; reference?: string }; amount?: { currency_code?: string; value?: string }; due_amount?: { currency_code?: string; value?: string } }`.

### `api.invoices.create(…)`

`POST /v2/invoicing/invoices` · [docs](<https://developer.paypal.com/api/invoicing/v2/invoices-create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `detail` | body | `{ currency_code: string; invoice_number?: string; invoice_date?: string; reference?: string; note?: string; memo?: string }` | yes | currency\_code is a three-letter ISO 4217 code; invoice\_date is a date (YYYY-MM-DD); note is shown to the recipient, memo is private. |
| `items` | body | `{ name: string; quantity: string; unit_amount: { currency_code: string; value: string }; description?: string }[]` | yes | The line items; quantity and value are decimal strings. |
| `primary_recipients` | body | `{ billing_info?: { email_address?: string; name?: { given_name?: string; surname?: string } } }[]` | no |  |

Returns provider response as-is (or `null` when empty).

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 38 characters, sent as `paypal-request-id`.

### `api.transactions.list(…)`

`GET /v1/reporting/transactions` · [docs](<https://developer.paypal.com/api/transaction-search/v1/search-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_date` | query | `string` | yes | An RFC 3339 date and time, seconds included. |
| `end_date` | query | `string` | yes | An RFC 3339 date and time, at most 31 days after start\_date. |
| `transaction_id` | query | `string` | no |  |
| `page` | query | `integer` | no | The page number, from 1. |
| `page_size` | query | `integer` | no | 1 to 500, 100 by default. |

Returns `{ transaction_details?: { transaction_info: { transaction_id: string; transaction_event_code?: string; transaction_initiation_date?: string; transaction_amount?: { currency_code?: string; value?: string }; transaction_status?: string; invoice_id?: string } }[]; page?: integer; total_pages?: integer }`.

### `api.subscriptions.list(…)`

`GET /v1/billing/subscriptions` · [docs](<https://developer.paypal.com/api/subscriptions/v1/subscriptions-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `statuses` | query | `string` | no | A comma-separated list of ACTIVE, SUSPENDED, CANCELLED and EXPIRED. |
| `plan_ids` | query | `string` | no | A comma-separated list of up to 70 plan IDs. |
| `page_size` | query | `integer` | no | 1 to 20, 10 by default. |

Yields `{ id: string; status?: string; plan_id?: string; start_time?: string; quantity?: string; create_time?: string; update_time?: string }`.

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /v1/billing/subscriptions/{id}` · [docs](<https://developer.paypal.com/api/subscriptions/v1/subscriptions-get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; status?: string; plan_id?: string; start_time?: string; quantity?: string; create_time?: string; update_time?: string }`.

### `api.products.list(…)`

`GET /v1/catalogs/products` · [docs](<https://developer.paypal.com/api/catalog-products/v1/products-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page` | query | `integer` | no | The page number, from 1. |
| `page_size` | query | `integer` | no | 1 to 20, 10 by default. |

Returns `{ products?: { id: string; name?: string; description?: string; create_time?: string }[] }`.
