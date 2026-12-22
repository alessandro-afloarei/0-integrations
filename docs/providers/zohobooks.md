# Zoho Books

Generated from [`src/catalogue/zohobooks.ts`](../../src/catalogue/zohobooks.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.zoho.com/books/api/v3/oauth/>
- Import: `import { zohobooks } from '0-integrations/catalogue/zohobooks'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiDomain}/books/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.zohobooks` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://accounts.zoho.com/oauth/v2/auth`; the code is exchanged at `https://{accountsHost}/oauth/v2/token`; the access token is sent in the `authorization` header as `Zoho-oauthtoken {token}`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountsHost` | Data centre | the user | `accounts.zoho.com` | `accounts.zoho.com`, `accounts.zoho.eu`, `accounts.zoho.in`, `accounts.zoho.com.au`, `accounts.zoho.jp`, `accounts.zohocloud.ca`, `accounts.zoho.sa` | The Zoho Accounts host of your data centre, by the domain you reach Zoho Books on: United States (.com) accounts.zoho.com, Europe (.eu) accounts.zoho.eu, India (.in) accounts.zoho.in, Australia (.com.au) accounts.zoho.com.au, Japan (.jp) accounts.zoho.jp, Canada (.ca) accounts.zohocloud.ca, Saudi Arabia (.sa) accounts.zoho.sa. |

- `{apiDomain}`: kept at sign-in from the token answer's `api_domain`.

Before consenting, the user reads: “Its contact permission also lets it email and text your contacts, invite them to your client portal, add bank accounts and cards to them to collect their payments automatically, turn their automated payment reminders on or off, mark them inactive and merge them; its settings permission also reads your users, expense categories and currencies.”

- Redirect URI: `<baseUrl>/callback/zohobooks`.
- Scopes: `ZohoBooks.contacts.READ`, `ZohoBooks.settings.READ`, `ZohoBooks.contacts.CREATE`, `ZohoBooks.invoices.READ`, `ZohoBooks.accountants.READ`, `ZohoBooks.bills.READ`.
- Refresh: `https://{accountsHost}/oauth/v2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://www.zoho.com/books/api/v3/contacts/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |
| `contact_type` | query | `string` (`customer`, `vendor`) | no |  |
| `per_page` | query | `integer` | no | Records per page. |

Yields `{ contact_id: unknown; contact_name?: string; company_name?: string; contact_type?: string; status?: string; email?: string; last_modified_time?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{contact_id}` · [docs](<https://www.zoho.com/books/api/v3/contacts/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | `string` | yes |  |
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |

Returns `{ contact: { contact_id: unknown; contact_name?: string; company_name?: string; contact_type?: string; status?: string; email?: string; last_modified_time?: string } }`.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://www.zoho.com/books/api/v3/contacts/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |
| `contact_name` | body | `string` | yes |  |
| `company_name` | body | `string` | no |  |
| `contact_type` | body | `string` (`customer`, `vendor`) | no |  |
| `website` | body | `string` | no |  |
| `billing_address` | body | `{ attention?: string; address?: string; street2?: string; city?: string; state?: string; zip?: string; country?: string; phone?: string }` | no |  |
| `shipping_address` | body | `{ attention?: string; address?: string; street2?: string; city?: string; state?: string; zip?: string; country?: string; phone?: string }` | no |  |
| `notes` | body | `string` | no |  |

Returns `{ contact: { contact_id: unknown; contact_name?: string; company_name?: string; contact_type?: string; status?: string; email?: string; last_modified_time?: string } }`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://www.zoho.com/books/api/v3/invoices/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |
| `customer_id` | query | `string` | no |  |
| `status` | query | `string` (`sent`, `draft`, `overdue`, `paid`, `void`, `unpaid`, `partially_paid`, `viewed`) | no |  |
| `per_page` | query | `integer` | no | Records per page. |

Yields `{ invoice_id: unknown; invoice_number?: string; customer_id?: unknown; customer_name?: string; status?: string; date?: string; due_date?: string; total?: number }`.

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{invoice_id}` · [docs](<https://www.zoho.com/books/api/v3/invoices/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_id` | path | `string` | yes |  |
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |

Returns `{ invoice: { invoice_id: unknown; invoice_number?: string; customer_id?: unknown; customer_name?: string; status?: string; date?: string; due_date?: string; total?: number } }`.

### `api.accounts.list(…)`

`GET /chartofaccounts` · [docs](<https://www.zoho.com/books/api/v3/chart-of-accounts/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |
| `per_page` | query | `integer` | no | Records per page. |

Yields `{ account_id: string; account_name?: string; account_code?: string; account_type?: string; is_active?: boolean; parent_account_id?: string; last_modified_time?: string }`.

Paged (`page`), read with `for await`.

### `api.bills.list(…)`

`GET /bills` · [docs](<https://www.zoho.com/books/api/v3/bills/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |
| `vendor_id` | query | `string` | no |  |
| `status` | query | `string` (`paid`, `open`, `overdue`, `void`, `partially_paid`) | no |  |
| `per_page` | query | `integer` | no | Records per page. |

Yields `{ bill_id: string; bill_number?: string; vendor_id?: string; vendor_name?: string; status?: string; date?: string; due_date?: string; total?: number }`.

Paged (`page`), read with `for await`.

### `api.bills.get(…)`

`GET /bills/{bill_id}` · [docs](<https://www.zoho.com/books/api/v3/bills/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bill_id` | path | `string` | yes |  |
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |

Returns `{ bill: { bill_id: string; bill_number?: string; vendor_id?: string; vendor_name?: string; status?: string; date?: string; due_date?: string; total?: number } }`.

### `api.items.list(…)`

`GET /items` · [docs](<https://www.zoho.com/books/api/v3/items/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |
| `per_page` | query | `integer` | no | Records per page. |

Yields `{ item_id: unknown; name?: string; status?: string; description?: string; rate?: number; sku?: string; product_type?: string; tax_id?: unknown }`.

Paged (`page`), read with `for await`.

### `api.taxes.list(…)`

`GET /settings/taxes` · [docs](<https://www.zoho.com/books/api/v3/taxes/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | `string` | yes | An `organization_id` from GET /organizations. |
| `per_page` | query | `integer` | no | Records per page. |

Yields `{ tax_id: string; tax_name?: string; tax_percentage?: number; tax_type?: string; is_default_tax?: boolean }`.

Paged (`page`), read with `for await`.
