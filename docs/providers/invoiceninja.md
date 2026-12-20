# Invoice Ninja

Generated from [`src/catalogue/invoiceninja.ts`](../../src/catalogue/invoiceninja.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api-docs.invoicing.co/>
- Import: `import { invoiceninja } from '0-integrations/catalogue/invoiceninja'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Help |
|---|---|---|---|---|
| `host` | Invoice Ninja host | the user | `invoicing.co` | invoicing.co, or the host name of your own Invoice Ninja server, without https://, with its port if it is not 443 (ninja.example.com:8443). Invoice Ninja runs at a domain's root, never under a path. A server without HTTPS, or with a certificate that is not publicly trusted, cannot connect. |
| `apiToken` | API token | the user, secret |  | Under Settings, Account Management, Integrations, then API tokens. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.clients.list(…)`

`GET /clients` · [docs](<https://api-docs.invoicing.co/#tag/clients/operation/getClients>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | `string` | no |  |
| `email` | query | `string` | no |  |
| `number` | query | `string` | no |  |
| `filter` | query | `string` | no | Searches the name, the id number and the contacts' names, emails and phones. |
| `status` | query | `string` | no | active, archived or deleted, comma separated. |
| `per_page` | query | `integer` | no | 20 by default. |

Yields `{ id: string; name?: string; number?: string; balance?: number; paid_to_date?: number; is_deleted?: boolean; created_at?: number; updated_at?: number }`.

Paged (`page`), read with `for await`.

### `api.clients.get(…)`

`GET /clients/{id}` · [docs](<https://api-docs.invoicing.co/#tag/clients/operation/showClient>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns provider response as-is (or `null` when empty).

### `api.clients.create(…)`

`POST /clients` · [docs](<https://api-docs.invoicing.co/#tag/clients/operation/storeClient>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contacts` | body | `{ first_name?: string; last_name?: string; email?: string; phone?: string }[]` | yes |  |
| `country_id` | body | `integer` | no | The country's ISO 3166 number, such as 826. |
| `country_code` | body | `string` | no | The ISO 3166 two- or three-letter code, in place of country\_id. |
| `name` | body | `string` | no |  |
| `website` | body | `string` | no |  |
| `phone` | body | `string` | no |  |
| `address1` | body | `string` | no |  |
| `address2` | body | `string` | no |  |
| `city` | body | `string` | no |  |
| `state` | body | `string` | no |  |
| `postal_code` | body | `string` | no |  |
| `vat_number` | body | `string` | no |  |
| `id_number` | body | `string` | no |  |
| `private_notes` | body | `string` | no |  |

Require at least one set: `country_id`; or `country_code`.

Returns provider response as-is (or `null` when empty).

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://api-docs.invoicing.co/#tag/invoices/operation/getInvoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status_id` | query | `integer` | no | 1 draft, 2 sent, 3 partial, 4 paid, 5 cancelled, 6 reversed. |
| `client_id` | query | `string` | no |  |
| `number` | query | `string` | no |  |
| `status` | query | `string` | no | active, archived or deleted, comma separated. |
| `per_page` | query | `integer` | no | 20 by default. |

Yields `{ id: string; client_id?: string; number?: string; status_id?: string; date?: string; due_date?: string; amount?: number; balance?: number }`.

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{id}` · [docs](<https://api-docs.invoicing.co/#tag/invoices/operation/showInvoice>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns provider response as-is (or `null` when empty).

### `api.products.list(…)`

`GET /products` · [docs](<https://api-docs.invoicing.co/#tag/products/operation/getProducts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `product_key` | query | `string` | no |  |
| `filter` | query | `string` | no | A product name. |
| `status` | query | `string` | no | active, archived or deleted, comma separated. |
| `per_page` | query | `integer` | no | 20 by default. |

Yields `{ id: string; product_key?: string; notes?: string; price?: number; cost?: number; quantity?: number; updated_at?: integer }`.

Paged (`page`), read with `for await`.

### `api.taxRates.list(…)`

`GET /tax_rates` · [docs](<https://api-docs.invoicing.co/#tag/tax_rates/operation/getTaxRates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default. |

Yields `{ id: string; name?: string; rate?: number; is_deleted?: boolean }`.

Paged (`page`), read with `for await`.

### `api.expenses.list(…)`

`GET /expenses` · [docs](<https://api-docs.invoicing.co/#tag/expenses/operation/getExpenses>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default. |

Yields `{ id: string; vendor_id?: string; client_id?: string; number?: string; amount?: number; date?: string; payment_date?: string; updated_at?: number }`.

Paged (`page`), read with `for await`.

### `api.expenses.get(…)`

`GET /expenses/{id}` · [docs](<https://api-docs.invoicing.co/#tag/expenses/operation/showExpense>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns provider response as-is (or `null` when empty).
