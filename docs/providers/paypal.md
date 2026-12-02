# PayPal

Generated from [`src/catalogue/paypal.ts`](../../src/catalogue/paypal.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `paypal`, imported from `0-integrations/catalogue/paypal`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.paypal.com/api/rest/authentication/
- Base URL: `https://{apiHost}`

## Sign-in

### Token

What the person enters is posted to `https://{apiHost}/v1/oauth2/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `api-m.paypal.com` | `api-m.paypal.com`, `api-m.sandbox.paypal.com` | Live, or the sandbox for testing. |
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Secret | the person, secret |  |  | Your own app's secret, for your own PayPal account: to use the API on behalf of other merchants, PayPal asks you to be part of its partner network. |

```ts
import { paypal } from '0-integrations/catalogue/paypal';

// In integrations({ ... }):
entries: [paypal],

// The person's form posts { secret: { clientSecret }, values: { apiHost, clientId } } to https://app.example.com/api/integrations/connect/paypal.
const api = await app.open(paypal, connectionId, owner);
const answer = await api?.invoices.list();
```

## Operations

A key ending in `?` may be missing or null.

### `invoices.list`

`GET /v2/invoicing/invoices` · [docs](https://developer.paypal.com/api/invoicing/v2/invoices-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no | 1 to 100, 20 by default. |

Returns an object with `items` (a list, each an object with `id` (a string), `status?` (a string), `detail?` (an object with `invoice_number?` (a string), `invoice_date?` (a string), `currency_code?` (a string), `reference?` (a string)), `amount?` (an object with `currency_code?` (a string), `value?` (a string)), `due_amount?` (an object with `currency_code?` (a string), `value?` (a string))).

Paged (`page`): a walk reads the records at `items`.

### `invoices.get`

`GET /v2/invoicing/invoices/{invoice_id}` · [docs](https://developer.paypal.com/api/invoicing/v2/invoices-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_id` | path | a string | yes |  |

Returns an object with `id` (a string), `status?` (a string), `detail?` (an object with `invoice_number?` (a string), `invoice_date?` (a string), `currency_code?` (a string), `reference?` (a string)), `amount?` (an object with `currency_code?` (a string), `value?` (a string)), `due_amount?` (an object with `currency_code?` (a string), `value?` (a string)).

### `invoices.create`

`POST /v2/invoicing/invoices` · [docs](https://developer.paypal.com/api/invoicing/v2/invoices-create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `detail` | body | an object with `currency_code` (a string), `invoice_number?` (a string), `invoice_date?` (a string), `reference?` (a string), `note?` (a string), `memo?` (a string) | yes | currency_code is a three-letter ISO 4217 code; invoice_date is a date (YYYY-MM-DD); note is shown to the recipient, memo is private. |
| `items` | body | a list, each an object with `name` (a string), `quantity` (a string), `unit_amount` (an object with `currency_code` (a string), `value` (a string)), `description?` (a string) | yes | The line items; quantity and value are decimal strings. |
| `primary_recipients` | body | a list, each an object with `billing_info?` (an object with `email_address?` (a string), `name?` (an object with `given_name?` (a string), `surname?` (a string))) | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `transactions.list`

`GET /v1/reporting/transactions` · [docs](https://developer.paypal.com/api/transaction-search/v1/search-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_date` | query | a string | yes | An RFC 3339 date and time, seconds included. |
| `end_date` | query | a string | yes | An RFC 3339 date and time, at most 31 days after start_date. |
| `transaction_id` | query | a string | no |  |
| `page` | query | an integer | no | The page number, from 1. |
| `page_size` | query | an integer | no | 1 to 500, 100 by default. |

Returns an object with `transaction_details?` (a list, each an object with `transaction_info` (an object with `transaction_id` (a string), `transaction_event_code?` (a string), `transaction_initiation_date?` (a string), `transaction_amount?` (an object with `currency_code?` (a string), `value?` (a string)), `transaction_status?` (a string), `invoice_id?` (a string))), `page?` (an integer), `total_pages?` (an integer).

### `subscriptions.list`

`GET /v1/billing/subscriptions` · [docs](https://developer.paypal.com/api/subscriptions/v1/subscriptions-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `statuses` | query | a string | no | A comma-separated list of ACTIVE, SUSPENDED, CANCELLED and EXPIRED. |
| `plan_ids` | query | a string | no | A comma-separated list of up to 70 plan IDs. |
| `page_size` | query | an integer | no | 1 to 20, 10 by default. |

Returns an object with `subscriptions` (a list, each an object with `id` (a string), `status?` (a string), `plan_id?` (a string), `start_time?` (a string), `quantity?` (a string), `create_time?` (a string), `update_time?` (a string)).

Paged (`page`): a walk reads the records at `subscriptions`.

### `subscriptions.get`

`GET /v1/billing/subscriptions/{id}` · [docs](https://developer.paypal.com/api/subscriptions/v1/subscriptions-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `status?` (a string), `plan_id?` (a string), `start_time?` (a string), `quantity?` (a string), `create_time?` (a string), `update_time?` (a string).

### `products.list`

`GET /v1/catalogs/products` · [docs](https://developer.paypal.com/api/catalog-products/v1/products-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page` | query | an integer | no | The page number, from 1. |
| `page_size` | query | an integer | no | 1 to 20, 10 by default. |

Returns an object with `products?` (a list, each an object with `id` (a string), `name?` (a string), `description?` (a string), `create_time?` (a string)).
