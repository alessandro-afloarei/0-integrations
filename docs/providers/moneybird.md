# Moneybird

Generated from [`src/catalogue/moneybird.ts`](../../src/catalogue/moneybird.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.moneybird.com/authentication.md>
- Import: `import { moneybird } from '0-integrations/catalogue/moneybird'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://moneybird.com/api/v2/{administrationId}`
- Base `api`: `https://moneybird.com/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.moneybird` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://moneybird.com/oauth/authorize`; the code is exchanged at `https://moneybird.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- `{administrationId}`: kept at sign-in from the account lookup's answer at `0.id`.

Before consenting, the user reads: “Only an owner of the Moneybird administration can authorize it. Its sales invoice permission also lets it send invoices and reminders to your customers, register and delete payments, change, credit, pause and delete invoices, mark them dubious or uncollectible, and cancel subscriptions; its documents permission lets it create, change and delete purchase invoices and register payments for them.”

- Redirect URI: `<baseUrl>/callback/moneybird`.
- Scopes: `sales_invoices`, `documents`, `settings`.
- Refresh: `https://moneybird.com/oauth/token`.
- Revoke: RFC 7009 at `https://moneybird.com/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(moneybird, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Personal API token | the user, secret | For your own Moneybird account: an app for other people connects with the OAuth 2 sign-in. Tick the sales invoices, documents and settings scopes. |

- `{administrationId}`: kept at sign-in from the account lookup's answer at `0.id`.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts.json` · [docs](<https://developer.moneybird.com/api/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | no | Free text over names, email, phone, customer id and address. |
| `include_archived` | query | `boolean` | no |  |
| `per_page` | query | `integer` | no | 1 to 100. |

Yields `{ id: string; company_name?: string; firstname?: string; lastname?: string; email?: string; customer_id?: string; city?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{id}.json` · [docs](<https://developer.moneybird.com/api/contacts>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; company_name?: string; firstname?: string; lastname?: string; email?: string; customer_id?: string; city?: string; updated_at?: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /contacts.json` · [docs](<https://developer.moneybird.com/api/contacts>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contact` | body | `{ company_name?: string; firstname?: string; lastname?: string; attention?: string; address1?: string; address2?: string; zipcode?: string; city?: string; country?: string; phone?: string; email?: string; customer_id?: string; tax_number?: string; chamber_of_commerce?: string }` | yes |

Require at least one set: `contact.company_name`; or `contact.firstname`; or `contact.lastname`.

Returns `{ id: string; company_name?: string; firstname?: string; lastname?: string; email?: string; customer_id?: string; city?: string; updated_at?: string }`.

### `api.contacts.update(…)`

`PATCH /contacts/{id}.json` · [docs](<https://developer.moneybird.com/api/contacts>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `contact` | body | `{ company_name?: string; firstname?: string; lastname?: string; attention?: string; address1?: string; address2?: string; zipcode?: string; city?: string; country?: string; phone?: string; email?: string; customer_id?: string; tax_number?: string; chamber_of_commerce?: string }` | yes |

Returns `{ id: string; company_name?: string; firstname?: string; lastname?: string; email?: string; customer_id?: string; city?: string; updated_at?: string }`.

### `api.salesInvoices.list(…)`

`GET /sales_invoices.json` · [docs](<https://developer.moneybird.com/api/sales_invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` | no | Comma-separated key:value terms, such as state:draft,period:this\_year; with no filter, period:this\_year applies. |
| `per_page` | query | `integer` | no | 1 to 100. |

Yields `{ id: string; contact_id?: string; invoice_id?: string; reference?: string; state?: string; invoice_date?: string; due_date?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.salesInvoices.get(…)`

`GET /sales_invoices/{id}.json` · [docs](<https://developer.moneybird.com/api/sales_invoices>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; contact_id?: string; invoice_id?: string; reference?: string; state?: string; invoice_date?: string; due_date?: string; updated_at?: string }` (or `null` on 404).

### `api.salesInvoices.create(…)`

`POST /sales_invoices.json` · [docs](<https://developer.moneybird.com/integration/creating-sales-invoices.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sales_invoice` | body | `{ contact_id: string; reference?: string; invoice_date?: string; due_date?: string; currency?: string; details_attributes?: { description?: string; price?: string; amount?: string; tax_rate_id?: string; ledger_account_id?: string; product_id?: string }[] }` | yes | Prices and amounts as decimal strings ("299.00", "1"). |

Returns `{ id: string; contact_id?: string; invoice_id?: string; reference?: string; state?: string; invoice_date?: string; due_date?: string; updated_at?: string }`.

### `api.ledgerAccounts.list(…)`

`GET /ledger_accounts.json` · [docs](<https://developer.moneybird.com/api/ledger_accounts>)

Returns `{ id: string; name?: string; account_type?: string; account_id?: string; parent_id?: string; active?: boolean; updated_at?: string }[]`.

### `api.purchaseInvoices.list(…)`

`GET /documents/purchase_invoices.json` · [docs](<https://developer.moneybird.com/api/documents_purchase_invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` | no | Comma-separated key:value terms, such as state:draft,period:this\_year; with no filter, period:this\_year applies. |
| `per_page` | query | `integer` | no | 1 to 100. |

Yields `{ id: string; contact_id?: string; reference?: string; state?: string; date?: string; due_date?: string; total_price_incl_tax?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.purchaseInvoices.get(…)`

`GET /documents/purchase_invoices/{id}.json` · [docs](<https://developer.moneybird.com/api/documents_purchase_invoices>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; contact_id?: string; reference?: string; state?: string; date?: string; due_date?: string; total_price_incl_tax?: string; updated_at?: string }` (or `null` on 404).

### `api.products.list(…)`

`GET /products.json` · [docs](<https://developer.moneybird.com/api/products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | no | Free text over description, title and identifier. |
| `per_page` | query | `integer` | no | 1 to 100. |

Yields `{ id: string; title?: string; description?: string; identifier?: string; price?: string; currency?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.taxRates.list(…)`

`GET /tax_rates.json` · [docs](<https://developer.moneybird.com/api/tax_rates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` | no | Comma-separated key:value terms, such as tax\_rate\_type:sales\_invoice. |
| `per_page` | query | `integer` | no | 1 to 100. |

Yields `{ id: string; name?: string; percentage?: unknown; tax_rate_type?: string; active?: boolean; updated_at?: string }`.

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `moneybird-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/moneybird`.
