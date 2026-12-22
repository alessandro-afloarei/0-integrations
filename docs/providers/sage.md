# Sage Accounting

Generated from [`src/catalogue/sage.ts`](../../src/catalogue/sage.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/authenticating/authentication.md>
- Import: `import { sage } from '0-integrations/catalogue/sage'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.accounting.sage.com/v3.1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.sage` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://www.sageone.com/oauth2/auth/central`; the code is exchanged at `https://oauth.accounting.sage.com/token`; the access token is sent as a Bearer token in `authorization`.

- `{business}`: kept at sign-in from the account lookup's answer at `id`.

Before consenting, the user reads: “It asks for Sage's full access, not read-only, so it can also change your business's accounting data, such as releasing a draft sales invoice into an unpaid one.”

- Redirect URI: `<baseUrl>/callback/sage`.
- Scopes: `full_access`.
- Refresh: `https://oauth.accounting.sage.com/token`.
- Revoke: RFC 7009 at `https://oauth.accounting.sage.com/revoke`, sending refresh token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/contacts/tags/contacts/paths/getcontacts.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | query | `string` | no | The contact name, company name or reference. |
| `email` | query | `string` | no | A contact person's email address. |
| `contact_type_id` | query | `string` | no | CUSTOMER or VENDOR. |
| `items_per_page` | query | `integer` | no | 20 by default, at most 200. |
| `attributes` | query | `string` | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields `{ id: string; displayed_as?: string; name?: string; reference?: string; email?: string; contact_types?: { id?: string }[]; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{key}` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/contacts/tags/contacts/paths/getcontactskey.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `key` | path | `string` | yes |

Returns `{ id: string; displayed_as?: string; name?: string; reference?: string; email?: string; contact_types?: { id?: string }[]; created_at?: string; updated_at?: string }`.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/contacts/tags/contacts/paths/postcontacts.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | `{ name: string; contact_type_ids: string[]; reference?: string; tax_number?: string; notes?: string; main_address?: { address_line_1?: string; address_line_2?: string; city?: string; region?: string; postal_code?: string; country_id?: string }; main_contact_person?: { name?: string; email?: string; telephone?: string; mobile?: string } }` | yes | contact\_type\_ids: one of CUSTOMER or VENDOR. |

Returns `{ id: string; displayed_as?: string; name?: string; reference?: string; email?: string; contact_types?: { id?: string }[]; created_at?: string; updated_at?: string }`.

### `api.salesInvoices.list(…)`

`GET /sales_invoices` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/sales-transactions/tags/sales-invoices/paths/getsalesinvoices.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | query | `string` | no | The invoice reference or the contact name. |
| `contact_id` | query | `string` | no |  |
| `status_id` | query | `string` | no |  |
| `from_date` | query | `string` | no |  |
| `to_date` | query | `string` | no |  |
| `items_per_page` | query | `integer` | no | 20 by default, at most 200. |
| `attributes` | query | `string` | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields `{ id: string; displayed_as?: string; invoice_number?: string; contact?: { id: string; displayed_as?: string }; date?: string; due_date?: string; status?: { id?: string; displayed_as?: string }; total_amount?: number }`.

Paged (`page`), read with `for await`.

### `api.salesInvoices.get(…)`

`GET /sales_invoices/{key}` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/sales-transactions/tags/sales-invoices/paths/getsalesinvoiceskey.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | `string` | yes |  |
| `mark_as_sent` | query | `false` | yes | Always false: the read marks nothing as sent. |

Returns `{ id: string; displayed_as?: string; invoice_number?: string; contact?: { id: string; displayed_as?: string }; date?: string; due_date?: string; status?: { id?: string; displayed_as?: string }; total_amount?: number }`.

### `api.salesInvoices.create(…)`

`POST /sales_invoices` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/sales-transactions/tags/sales-invoices/paths/postsalesinvoices.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sales_invoice` | body | `{ contact_id: string; date: string; status_id: "DRAFT"; due_date?: string; reference?: string; notes?: string; invoice_lines: { description: string; ledger_account_id: string; quantity: string; unit_price: string; tax_rate_id: string; tax_amount?: string; discount_amount?: string; product_id?: string; service_id?: string }[] }` | yes | Amounts and quantities as decimal strings, as Sage asks; tax\_amount is required unless the tax rate is zero, exempt or no tax. |

Returns `{ id: string; displayed_as?: string; invoice_number?: string; contact?: { id: string; displayed_as?: string }; date?: string; due_date?: string; status?: { id?: string; displayed_as?: string }; total_amount?: number }`.

### `api.ledgerAccounts.list(…)`

`GET /ledger_accounts` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/chart-of-accounts/tags/ledger-accounts/paths/getledgeraccounts.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `visible_in` | query | `string` (`sales`, `banking`, `expenses`, `other_payments`, `other_receipts`, `journals`, `reporting`) | no |  |
| `items_per_page` | query | `integer` | no | 20 by default, at most 200. |
| `attributes` | query | `string` | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields `{ id: string; displayed_as?: string; name?: string; nominal_code?: integer; ledger_account_type?: { id: string; displayed_as?: string } }`.

Paged (`page`), read with `for await`.

### `api.purchaseInvoices.list(…)`

`GET /purchase_invoices` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/purchase-transactions/tags/purchase-invoices/paths/getpurchaseinvoices.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | query | `string` | no | The invoice reference or the contact name. |
| `contact_id` | query | `string` | no |  |
| `status_id` | query | `string` | no |  |
| `from_date` | query | `string` | no |  |
| `to_date` | query | `string` | no |  |
| `items_per_page` | query | `integer` | no | 20 by default, at most 200. |
| `attributes` | query | `string` | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields `{ id: string; displayed_as?: string; vendor_reference?: string; contact?: { id: string; displayed_as?: string }; date?: string; due_date?: string; status?: { id?: string; displayed_as?: string }; total_amount?: unknown }`.

Paged (`page`), read with `for await`.

### `api.purchaseInvoices.get(…)`

`GET /purchase_invoices/{key}` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/purchase-transactions/tags/purchase-invoices/paths/getpurchaseinvoiceskey.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `key` | path | `string` | yes |

Returns `{ id: string; displayed_as?: string; vendor_reference?: string; contact?: { id: string; displayed_as?: string }; date?: string; due_date?: string; status?: { id?: string; displayed_as?: string }; total_amount?: unknown }`.

### `api.products.list(…)`

`GET /products` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/products-and-services/tags/products/paths/getproducts.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | query | `string` | no | The item code or description. |
| `active` | query | `boolean` | no |  |
| `items_per_page` | query | `integer` | no | 20 by default, at most 200. |
| `attributes` | query | `string` | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields `{ id: string; displayed_as?: string; item_code?: string; description?: string; active?: boolean }`.

Paged (`page`), read with `for await`.

### `api.taxRates.list(…)`

`GET /tax_rates` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/taxes/tags/tax-rates/paths/gettaxrates.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `usage` | query | `string` (`sales`, `purchase`) | no |  |
| `items_per_page` | query | `integer` | no | 20 by default, at most 200. |
| `attributes` | query | `string` | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields `{ id: string; displayed_as?: string; name?: string; percentage?: unknown; is_visible?: boolean }`.

Paged (`page`), read with `for await`.
