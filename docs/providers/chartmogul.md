# ChartMogul

Generated from [`src/catalogue/chartmogul.ts`](../../src/catalogue/chartmogul.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://dev.chartmogul.com/docs/authentication>
- Import: `import { chartmogul } from '0-integrations/catalogue/chartmogul'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.chartmogul.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Under Settings, Your Account, API Keys. A read-only key cannot create or update customers. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://dev.chartmogul.com/reference/customers/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Customers with this email address. |
| `external_id` | query | `string` | no |  |
| `data_source_uuid` | query | `string` | no |  |
| `status` | query | `string` | no | A lead status (New\_Lead, …) or Active, Past\_Due, Cancelled. |
| `per_page` | query | `integer` | no | Results a page: 200 at most, and by default. |

Yields `{ uuid: string; id?: integer; external_id?: string; name?: string; email?: string; company?: string; status?: string; data_source_uuid?: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customer_uuid}` · [docs](<https://dev.chartmogul.com/reference/customers/retrieve/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_uuid` | path | `string` | yes | The ChartMogul UUID of the customer (cus\_…). |

Returns `{ uuid: string; id?: integer; external_id?: string; name?: string; email?: string; company?: string; status?: string; data_source_uuid?: string }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://dev.chartmogul.com/reference/customers/add/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data_source_uuid` | body | `string` | yes | The source the customer is from. |
| `external_id` | body | `string` | yes | Your own unique id for the customer. |
| `name` | body | `string` | no | Deprecated by ChartMogul in favour of a contact's name. |
| `email` | body | `string` | no | Deprecated by ChartMogul in favour of a contact's email. |
| `company` | body | `string` | no |  |
| `country` | body | `string` | no | ISO 3166 alpha-2, e.g. US. |
| `state` | body | `string` | no | The US state as ISO 3166-2, e.g. US-CA. |
| `city` | body | `string` | no |  |
| `zip` | body | `string` | no |  |

Returns `{ uuid: string; id?: integer; external_id?: string; name?: string; email?: string; company?: string; status?: string; data_source_uuid?: string }`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://dev.chartmogul.com/reference/invoices/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_uuid` | query | `string` | no |  |
| `data_source_uuid` | query | `string` | no |  |
| `external_id` | query | `string` | no |  |
| `per_page` | query | `integer` | no | Results a page: 200 at most, and by default. |

Yields `{ uuid: string; customer_uuid?: string; external_id?: string; date?: string; due_date?: string; currency?: string; status?: string; collection_method?: string }`.

Paged (`cursor`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{invoice_uuid}` · [docs](<https://dev.chartmogul.com/reference/invoices/retrieve/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoice_uuid` | path | `string` | yes |

Returns `{ uuid: string; customer_uuid?: string; external_id?: string; date?: string; due_date?: string; currency?: string; status?: string; collection_method?: string }` (or `null` on 404).

### `api.transactions.get(…)`

`GET /transactions/{transaction_uuid}` · [docs](<https://dev.chartmogul.com/reference/transactions/retrieve/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transaction_uuid` | path | `string` | yes |

Returns `{ uuid: string; external_id?: string; type?: string; date?: string; result?: string; amount_in_cents?: unknown }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /customers/{customer_uuid}/subscriptions` · [docs](<https://dev.chartmogul.com/reference/subscriptions/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_uuid` | path | `string` | yes | The ChartMogul UUID of the customer (cus\_…). |
| `per_page` | query | `integer` | no | Results a page: 200 at most, and by default. |

Yields `{ uuid: string; id?: integer; external_id?: string; plan?: string; status?: string; mrr?: number; "start-date"?: string; "end-date"?: string }`.

Paged (`cursor`), read with `for await`.

### `api.plans.list(…)`

`GET /plans` · [docs](<https://dev.chartmogul.com/reference/plans/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data_source_uuid` | query | `string` | no |  |
| `external_id` | query | `string` | no |  |
| `per_page` | query | `integer` | no | Results a page: 200 at most, and by default. |

Yields `{ uuid: string; name?: string; external_id?: string; data_source_uuid?: string; interval_count?: integer; interval_unit?: string }`.

Paged (`cursor`), read with `for await`.
