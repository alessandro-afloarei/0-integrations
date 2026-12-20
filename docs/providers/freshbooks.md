# FreshBooks

Generated from [`src/catalogue/freshbooks.ts`](../../src/catalogue/freshbooks.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.freshbooks.com/api/authentication>
- Import: `import { freshbooks } from '0-integrations/catalogue/freshbooks'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.freshbooks.com/accounting/account/{accountId}`
- Base `api`: `https://api.freshbooks.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.freshbooks` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.freshbooks.com/oauth/authorize/`; the code is exchanged at `https://api.freshbooks.com/auth/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- `{accountId}`: kept at sign-in from the account lookup's answer at `response.business_memberships.0.business.account_id`.

Before consenting, the user reads: “Its client and invoice permissions let it change clients and invoices in any way, archiving and deleting included, and mark an invoice as sent or email it to its recipients.”

- Redirect URI: `<baseUrl>/callback/freshbooks`.
- Scopes: `user:profile:read`, `user:clients:read`, `user:clients:write`, `user:invoices:read`, `user:invoices:write`, `user:bills:read`, `user:billable_items:read`, `user:taxes:read`.
- Refresh: `https://api.freshbooks.com/auth/oauth/token`.
- Revoke: RFC 7009 at `https://api.freshbooks.com/auth/oauth/revoke`, sending refresh token, else access token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.clients.list(…)`

`GET /users/clients` · [docs](<https://www.freshbooks.com/api/clients>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search[email]` | query | `string` | no | Matches the exact email. |
| `per_page` | query | `integer` | no | At most 100. |

Yields `{ id: integer; fname?: string; lname?: string; organization?: string; email?: string; currency_code?: string; vis_state?: integer; updated?: string }`.

Paged (`page`), read with `for await`.

### `api.clients.get(…)`

`GET /users/clients/{clientId}` · [docs](<https://www.freshbooks.com/api/clients>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `clientId` | path | `integer` | yes |

Returns `{ response: { result: { client: { id: integer; fname?: string; lname?: string; organization?: string; email?: string; currency_code?: string; vis_state?: integer; updated?: string } } } }`.

### `api.clients.create(…)`

`POST /users/clients` · [docs](<https://www.freshbooks.com/api/clients>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `client` | body | `{ fname?: string; lname?: string; organization?: string; email?: string; bus_phone?: string; mob_phone?: string; p_street?: string; p_street2?: string; p_city?: string; p_province?: string; p_code?: string; p_country?: string; currency_code?: string; note?: string }` | yes |

Returns `{ response: { result: { client: { id: integer; fname?: string; lname?: string; organization?: string; email?: string; currency_code?: string; vis_state?: integer; updated?: string } } } }`.

### `api.invoices.list(…)`

`GET /invoices/invoices` · [docs](<https://www.freshbooks.com/api/invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search[customerid]` | query | `integer` | no | Matches the exact client id. |
| `search[v3_status]` | query | `string` | no | Matches the exact v3 status, such as draft or paid. |
| `per_page` | query | `integer` | no | At most 100. |

Yields `{ id: integer; invoice_number?: string; customerid?: integer; create_date?: string; due_date?: string; v3_status?: string; amount?: { amount?: string; code?: string }; updated?: string }`.

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/invoices/{invoiceId}` · [docs](<https://www.freshbooks.com/api/invoices>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoiceId` | path | `integer` | yes |

Returns `{ response: { result: { invoice: { id: integer; invoice_number?: string; customerid?: integer; create_date?: string; due_date?: string; v3_status?: string; amount?: { amount?: string; code?: string }; updated?: string } } } }`.

### `api.invoices.create(…)`

`POST /invoices/invoices` · [docs](<https://www.freshbooks.com/api/invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice` | body | `{ customerid: integer; create_date: string; invoice_number?: string; currency_code?: string; notes?: string; terms?: string; po_number?: string; due_offset_days?: integer; lines?: { name?: string; description?: string; qty?: number; unit_cost?: { amount?: string; code?: string }; taxName1?: string; taxAmount1?: number; taxName2?: string; taxAmount2?: number }[] }` | yes | customerid and create\_date (YYYY-MM-DD) are required; a line unit\_cost is an amount string and a currency code. |

Returns `{ response: { result: { invoice: { id: integer; invoice_number?: string; customerid?: integer; create_date?: string; due_date?: string; v3_status?: string; amount?: { amount?: string; code?: string }; updated?: string } } } }`.

### `api.bills.list(…)`

`GET /bills/bills` · [docs](<https://www.freshbooks.com/api/bills>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | At most 100. |

Yields `{ id: integer; bill_number?: string; status?: string; issue_date?: string; due_date?: string; currency_code?: string; amount?: { amount?: string; code?: string }; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.bills.get(…)`

`GET /bills/bills/{billId}` · [docs](<https://www.freshbooks.com/api/bills>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `billId` | path | `integer` | yes |

Returns `{ response: { result: { bill: { id: integer; bill_number?: string; status?: string; issue_date?: string; due_date?: string; currency_code?: string; amount?: { amount?: string; code?: string }; updated_at?: string } } } }`.

### `api.items.list(…)`

`GET /items/items` · [docs](<https://www.freshbooks.com/api/items>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | At most 100. |

Yields `{ id: integer; name?: string; description?: string; sku?: string; unit_cost?: { amount?: string; code?: string }; vis_state?: integer; updated?: string }`.

Paged (`page`), read with `for await`.

### `api.taxes.list(…)`

`GET /taxes/taxes` · [docs](<https://www.freshbooks.com/api/taxes>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | At most 100. |

Yields `{ id: integer; name?: string; number?: string; amount?: string; compound?: boolean; updated?: string }`.

Paged (`page`), read with `for await`.
