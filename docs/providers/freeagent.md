# FreeAgent

Generated from [`src/catalogue/freeagent.ts`](../../src/catalogue/freeagent.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://dev.freeagent.com/docs/oauth>
- Import: `import { freeagent } from '0-integrations/catalogue/freeagent'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.freeagent` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{apiHost}/v2/approve_app`; the code is exchanged at `https://{apiHost}/v2/token_endpoint`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the user | `api.freeagent.com` | `api.freeagent.com`, `api.sandbox.freeagent.com` | Live, or the sandbox for testing. |

Before consenting, the user reads: “It can read and change whatever your FreeAgent user permissions allow.”

- Redirect URI: `<baseUrl>/callback/freeagent`.
- Scopes: none.
- Refresh: `https://{apiHost}/v2/token_endpoint`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://dev.freeagent.com/docs/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view` | query | `string` | no | active (the default), all, clients, suppliers, hidden and others. |
| `sort` | query | `string` | no | name (the default), created\_at or updated\_at; a leading - descends. |
| `updated_since` | query | `string` | no | An ISO 8601 date and time. |
| `per_page` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ url: string; first_name?: string; last_name?: string; organisation_name?: string; email?: string; status?: string; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{id}` · [docs](<https://dev.freeagent.com/docs/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes | The number that ends the record's url. |

Returns `{ contact: { url: string; first_name?: string; last_name?: string; organisation_name?: string; email?: string; status?: string; created_at?: string; updated_at?: string } }`.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://dev.freeagent.com/docs/contacts>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contact` | body | `{ first_name?: string; last_name?: string; organisation_name?: string; email?: string; billing_email?: string; phone_number?: string; mobile?: string; address1?: string; address2?: string; address3?: string; town?: string; region?: string; postcode?: string; country?: string }` | yes |

Require at least one set: `contact.organisation_name`; or `contact.first_name` and `contact.last_name`.

Returns `{ contact: { url: string; first_name?: string; last_name?: string; organisation_name?: string; email?: string; status?: string; created_at?: string; updated_at?: string } }`.

### `api.contacts.update(…)`

`PUT /contacts/{id}` · [docs](<https://dev.freeagent.com/docs/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes | The number that ends the record's url. |
| `contact` | body | `{ first_name?: string; last_name?: string; organisation_name?: string; email?: string; billing_email?: string; phone_number?: string; mobile?: string; address1?: string; address2?: string; address3?: string; town?: string; region?: string; postcode?: string; country?: string }` | yes | Only the fields to update. |

Returns provider response as-is (or `null` when empty).

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://dev.freeagent.com/docs/invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view` | query | `string` | no | all (the default), draft, open, overdue, paid and others. |
| `contact` | query | `string` | no | A contact's url: its invoices only. |
| `updated_since` | query | `string` | no | An ISO 8601 date and time. |
| `per_page` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ url: string; contact?: string; reference?: string; status?: string; dated_on?: string; due_on?: string; total_value?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{id}` · [docs](<https://dev.freeagent.com/docs/invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes | The number that ends the record's url. |

Returns `{ invoice: { url: string; contact?: string; reference?: string; status?: string; dated_on?: string; due_on?: string; total_value?: string; updated_at?: string } }`.

### `api.invoices.create(…)`

`POST /invoices` · [docs](<https://dev.freeagent.com/docs/invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice` | body | `{ contact: string; dated_on: string; payment_terms_in_days: integer; reference?: string; due_on?: string; currency?: string; comments?: string; po_reference?: string; send_new_invoice_emails: false; send_reminder_emails: false; send_thank_you_emails: false; invoice_items?: { description: string; item_type?: string; quantity?: string; price?: string; sales_tax_rate?: string }[] }` | yes | contact is a contact's url; dated\_on is YYYY-MM-DD; an item's price is required unless its item\_type is time based. |

Returns `{ invoice: { url: string; contact?: string; reference?: string; status?: string; dated_on?: string; due_on?: string; total_value?: string; updated_at?: string } }`.

### `api.categories.list(…)`

`GET /categories` · [docs](<https://dev.freeagent.com/docs/categories>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sub_accounts` | query | `boolean` | no | true lists sub accounts in place of their top accounts. |

Returns `{ admin_expenses_categories?: { url: string; description?: string; nominal_code?: string; group_description?: string }[]; cost_of_sales_categories?: { url: string; description?: string; nominal_code?: string; group_description?: string }[]; income_categories?: { url: string; description?: string; nominal_code?: string; group_description?: string }[]; general_categories?: { url: string; description?: string; nominal_code?: string; group_description?: string }[] }`.

### `api.bills.list(…)`

`GET /bills` · [docs](<https://dev.freeagent.com/docs/bills>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view` | query | `string` | no | all (the default), open, overdue, paid and others. |
| `contact` | query | `string` | no | A contact's url: its bills only. |
| `from_date` | query | `string` | no |  |
| `to_date` | query | `string` | no |  |
| `updated_since` | query | `string` | no | An ISO 8601 date and time. |
| `per_page` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ url: string; contact?: string; reference?: string; status?: string; dated_on?: string; due_on?: string; total_value?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.bills.get(…)`

`GET /bills/{id}` · [docs](<https://dev.freeagent.com/docs/bills>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes | The number that ends the record's url. |

Returns `{ bill: { url: string; contact?: string; reference?: string; status?: string; dated_on?: string; due_on?: string; total_value?: string; updated_at?: string } }`.

### `api.priceListItems.list(…)`

`GET /price_list_items` · [docs](<https://dev.freeagent.com/docs/price_list_items>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | `string` | no | created\_at (the default), code or updated\_at; a leading - descends. |
| `per_page` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ url: string; code?: string; description?: string; item_type?: string; price?: string; quantity?: string; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.
