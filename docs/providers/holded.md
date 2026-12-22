# Holded

Generated from [`src/catalogue/holded.ts`](../../src/catalogue/holded.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.holded.com/en-us/developers/authentication>
- Import: `import { holded } from '0-integrations/catalogue/holded'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.holded.com/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Under Settings, then API. Give it account:info.read, contacts:contacts.read and .write, sales:invoices.read, accounting:chart-of-accounts.read, accounting:purchases.read, accounting:taxes.read and inventory:products.read. Every call counts against the plan's monthly quota (500 on Starter): past it, the excess is billed monthly, or a monthly plan moves up a plan automatically (two steps at most). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://www.holded.com/en-us/developers/api-reference/contact/list-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Exact match. |
| `phone` | query | `string` | no |  |
| `code` | query | `string` | no | The tax identification number, exact match. |
| `type` | query | `string` (`client`, `debtor`, `supplier`, `creditor`, `lead`) | no |  |
| `limit` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ id: string; name?: string; code?: string; email?: string; type?: string; is_person?: boolean; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{contactId}` · [docs](<https://www.holded.com/en-us/developers/api-reference/contact/get-a-contact-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contactId` | path | `string` | yes |

Returns `{ id: string; name?: string; code?: string; email?: string; type?: string; is_person?: boolean; created_at?: string; updated_at?: string }`.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://www.holded.com/en-us/developers/api-reference/contact/create-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes |  |
| `code` | body | `string` or `null` | no | The tax identification number (NIF, CIF). |
| `vat_number` | body | `string` or `null` | no |  |
| `trade_name` | body | `string` or `null` | no |  |
| `is_person` | body | `boolean` | no |  |
| `email` | body | `string` or `null` | no | Several may be sent, separated by commas or semicolons. |
| `phone` | body | `string` or `null` | no |  |
| `mobile` | body | `string` or `null` | no |  |
| `website` | body | `string` or `null` | no |  |
| `type` | body | `string` (`client`, `debtor`, `supplier`, `creditor`, `lead`) or `null` | no |  |
| `bill_address` | body | `{ address?: string; city?: string; postal_code?: string; province?: string; country?: string; country_code?: string; info?: string }` or `null` | no |  |

Returns `{ id: string }`.

### `api.contacts.update(…)`

`PATCH /contacts/{contactId}` · [docs](<https://www.holded.com/en-us/developers/api-reference/contact/update-some-fields-of-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | `string` | yes |  |
| `name` | body | `string` | no |  |
| `code` | body | `string` or `null` | no | The tax identification number (NIF, CIF). |
| `vat_number` | body | `string` or `null` | no |  |
| `trade_name` | body | `string` or `null` | no |  |
| `is_person` | body | `boolean` | no |  |
| `email` | body | `string` or `null` | no | Several may be sent, separated by commas or semicolons. |
| `phone` | body | `string` or `null` | no |  |
| `mobile` | body | `string` or `null` | no |  |
| `website` | body | `string` or `null` | no |  |
| `type` | body | `string` (`client`, `debtor`, `supplier`, `creditor`, `lead`) or `null` | no |  |
| `bill_address` | body | `{ address?: string; city?: string; postal_code?: string; province?: string; country?: string; country_code?: string; info?: string }` or `null` | no |  |

Returns `{ status: integer }`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://www.holded.com/en-us/developers/api-reference/invoices/list-invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | query | `string` | no |  |
| `status` | query | `string` (`pending`, `completed`, `partial`, `cancelled`, `failed`, `overdue`, `outstanding`) | no | A payment status. |
| `start_date` | query | `string` | no | Issued on or after this date (ISO 8601). |
| `end_date` | query | `string` | no | Issued on or before this date (ISO 8601). |
| `approval_status` | query | `string` (`draft`, `approved`) | no |  |
| `limit` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; document_number?: string; contact_id?: string; contact_name?: string; date?: string; due_date?: string; total?: string; status?: string }`.

Paged (`cursor`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{invoiceId}` · [docs](<https://www.holded.com/en-us/developers/api-reference/invoices/get-an-invoice>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoiceId` | path | `string` | yes |

Returns `{ id: string; document_number?: string; contact_id?: string; contact_name?: string; date?: string; due_date?: string; total?: string; status?: string }`.

### `api.accounts.list(…)`

`GET /accounting-accounts` · [docs](<https://www.holded.com/en-us/developers/api-reference/accounting/list-chart-of-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `archived` | query | `boolean` | no |  |
| `include_empty` | query | `boolean` | no |  |
| `text` | query | `string` | no | Part of an account's name or number. |

Returns `{ items: { id: string; number?: integer; name?: string; group?: string; archived?: boolean }[] }`.

### `api.purchases.list(…)`

`GET /purchases` · [docs](<https://www.holded.com/en-us/developers/api-reference/purchases/list-purchases>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | query | `string` | no |  |
| `status` | query | `string` (`pending`, `completed`, `partial`, `cancelled`, `failed`, `overdue`, `outstanding`) | no | A payment status. |
| `start_date` | query | `string` | no | Issued on or after this date (ISO 8601). |
| `end_date` | query | `string` | no | Issued on or before this date (ISO 8601). |
| `approval_status` | query | `string` (`draft`, `approved`) | no |  |
| `limit` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; document_number?: string; contact_id?: string; contact_name?: string; date?: string; due_date?: string; total?: string; status?: string }`.

Paged (`cursor`), read with `for await`.

### `api.purchases.get(…)`

`GET /purchases/{purchaseId}` · [docs](<https://www.holded.com/en-us/developers/api-reference/purchases/get-a-purchase>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `purchaseId` | path | `string` | yes |

Returns `{ id: string; document_number?: string; contact_id?: string; contact_name?: string; date?: string; due_date?: string; total?: string; status?: string }`.

### `api.products.list(…)`

`GET /products` · [docs](<https://www.holded.com/en-us/developers/api-reference/products/list-all-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | `string` | no |  |
| `limit` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; name?: string; sku?: string; price?: string; kind?: string; archived?: boolean }`.

Paged (`cursor`), read with `for await`.

### `api.taxes.list(…)`

`GET /taxes` · [docs](<https://www.holded.com/en-us/developers/api-reference/tax/list-all-taxes>)

Returns `{ items: { id: string; name?: string; amount?: string; type?: string; key?: string }[] }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-holded-webhook-signature` after `sha256=`.

Webhook endpoint: `<baseUrl>/webhooks/holded`.
