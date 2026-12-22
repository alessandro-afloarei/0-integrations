# Maxio Advanced Billing

Generated from [`src/catalogue/maxio.ts`](../../src/catalogue/maxio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.maxio.com/http/getting-started/authentication>
- Import: `import { maxio } from '0-integrations/catalogue/maxio'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and password `X`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Site host | the user | Your site's API host: \<subdomain\>.chargify.com, or \<site\>.ebilling.maxio.com if your account is hosted in the EU. |
| `apiKey` | API key | the user, secret | An API key of the site, from Config, Integrations, API Keys. It reaches that site only. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/customers/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default (50 for customers), at most 200. |
| `q` | query | `string` | no | A search: an email, an ID, a reference or an organization. |

Yields `{ customer: { id: integer; first_name?: string; last_name?: string; email?: string; organization?: string; reference?: string; created_at?: string; updated_at?: string } }`.

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/customers/read-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ customer: { id: integer; first_name?: string; last_name?: string; email?: string; organization?: string; reference?: string; created_at?: string; updated_at?: string } }`.

### `api.customers.create(…)`

`POST /customers.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/customers/create-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer` | body | `{ first_name: string; last_name: string; email: string; organization?: string; reference?: string; phone?: string; address?: string; address_2?: string; city?: string; state?: string; zip?: string; country?: string }` | yes |

Returns `{ customer: { id: integer; first_name?: string; last_name?: string; email?: string; organization?: string; reference?: string; created_at?: string; updated_at?: string } }`.

### `api.invoices.list(…)`

`GET /invoices.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/invoices/list-invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default (50 for customers), at most 200. |
| `subscription_id` | query | `integer` | no |  |

Yields `{ uid: string; number?: string; status?: string; customer_id?: integer; subscription_id?: integer; currency?: string; total_amount?: string; due_date?: string }`.

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{uid}.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/invoices/read-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uid` | path | `string` | yes | The invoice uid (inv\_…), not its number. |

Returns `{ uid: string; number?: string; status?: string; customer_id?: integer; subscription_id?: integer; currency?: string; total_amount?: string; due_date?: string }`.

### `api.invoices.create(…)`

`POST /subscriptions/{subscription_id}/invoices.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/invoices/create-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | `integer` | yes |  |
| `invoice` | body | `{ status: "draft"; line_items?: { title: string; quantity: number; unit_price: string; description?: string }[]; memo?: string; net_terms?: integer }` | yes | Each line item, at a minimum, must include a title, a quantity and a unit price. |

Returns `{ invoice: { uid: string; number?: string; status?: string; customer_id?: integer; subscription_id?: integer; currency?: string; total_amount?: string; due_date?: string } }`.

### `api.subscriptions.list(…)`

`GET /subscriptions.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/subscriptions/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default (50 for customers), at most 200. |
| `customer_id` | query | `integer` | no |  |

Yields `{ subscription: { id: integer; state?: string; customer?: { id?: integer }; product?: { id?: integer; name?: string }; current_period_ends_at?: string; created_at?: string; updated_at?: string } }`.

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/subscriptions/read-subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `subscription_id` | path | `integer` | yes |

Returns `{ subscription: { id: integer; state?: string; customer?: { id?: integer }; product?: { id?: integer; name?: string }; current_period_ends_at?: string; created_at?: string; updated_at?: string } }`.

### `api.products.list(…)`

`GET /products.json` · [docs](<https://developers.maxio.com/http/advanced-billing-api/api-endpoints/products/list-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default (50 for customers), at most 200. |

Yields `{ product: { id: integer; name?: string; handle?: string; description?: string; price_in_cents?: integer; interval?: integer; interval_unit?: string; created_at?: string } }`.

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-chargify-webhook-signature-hmac-sha-256`.

Webhook endpoint: `<baseUrl>/webhooks/maxio`.
