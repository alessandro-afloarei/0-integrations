# FreshBooks

Generated from [`src/catalogue/freshbooks.ts`](../../src/catalogue/freshbooks.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `freshbooks`, imported from `0-integrations/catalogue/freshbooks`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.freshbooks.com/api/authentication
- Base URL: `https://api.freshbooks.com/accounting/account/{accountId}`

## Sign-in

### OAuth 2

The person consents at `https://auth.freshbooks.com/oauth/authorize/`; the code is exchanged at `https://api.freshbooks.com/auth/oauth/token`.

Before consenting, the person reads: “Its client and invoice permissions let it change clients and invoices in any way, archiving and deleting included, and mark an invoice as sent or email it to its recipients.”

- Scopes asked: `user:profile:read`, `user:clients:read`, `user:clients:write`, `user:invoices:read`, `user:invoices:write`, `user:bills:read`, `user:billable_items:read`, `user:taxes:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.freshbooks.com/auth/oauth/token`.
- Revoke: none declared.

```ts
import { freshbooks } from '0-integrations/catalogue/freshbooks';

// In integrations({ ... }):
entries: [freshbooks],
oauth: { freshbooks: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/freshbooks; the person starts with a form posted to https://app.example.com/api/integrations/connect/freshbooks.
const api = await app.open(freshbooks, connectionId, owner);
const answer = await api?.clients.list();
```

## Operations

A key ending in `?` may be missing or null.

### `clients.list`

`GET /users/clients` · [docs](https://www.freshbooks.com/api/clients)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search[email]` | query | a string | no | Matches the exact email. |
| `per_page` | query | an integer | no | At most 100. |

Returns an object with `response` (an object with `result` (an object with `clients` (a list, each an object with `id` (an integer), `fname?` (a string), `lname?` (a string), `organization?` (a string), `email?` (a string), `currency_code?` (a string), `vis_state?` (an integer), `updated?` (a string)))).

Paged (`page`): a walk reads the records at `response.result.clients`.

### `clients.get`

`GET /users/clients/{clientId}` · [docs](https://www.freshbooks.com/api/clients)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientId` | path | an integer | yes |  |

Returns an object with `response` (an object with `result` (an object with `client` (an object with `id` (an integer), `fname?` (a string), `lname?` (a string), `organization?` (a string), `email?` (a string), `currency_code?` (a string), `vis_state?` (an integer), `updated?` (a string)))).

### `clients.create`

`POST /users/clients` · [docs](https://www.freshbooks.com/api/clients)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `client` | body | an object with `fname?` (a string), `lname?` (a string), `organization?` (a string), `email?` (a string), `bus_phone?` (a string), `mob_phone?` (a string), `p_street?` (a string), `p_street2?` (a string), `p_city?` (a string), `p_province?` (a string), `p_code?` (a string), `p_country?` (a string), `currency_code?` (a string), `note?` (a string) | yes |  |

Returns an object with `response` (an object with `result` (an object with `client` (an object with `id` (an integer), `fname?` (a string), `lname?` (a string), `organization?` (a string), `email?` (a string), `currency_code?` (a string), `vis_state?` (an integer), `updated?` (a string)))).

### `invoices.list`

`GET /invoices/invoices` · [docs](https://www.freshbooks.com/api/invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search[customerid]` | query | an integer | no | Matches the exact client id. |
| `search[v3_status]` | query | a string | no | Matches the exact v3 status, such as draft or paid. |
| `per_page` | query | an integer | no | At most 100. |

Returns an object with `response` (an object with `result` (an object with `invoices` (a list, each an object with `id` (an integer), `invoice_number?` (a string), `customerid?` (an integer), `create_date?` (a string), `due_date?` (a string), `v3_status?` (a string), `amount?` (an object with `amount?` (a string), `code?` (a string)), `updated?` (a string)))).

Paged (`page`): a walk reads the records at `response.result.invoices`.

### `invoices.get`

`GET /invoices/invoices/{invoiceId}` · [docs](https://www.freshbooks.com/api/invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoiceId` | path | an integer | yes |  |

Returns an object with `response` (an object with `result` (an object with `invoice` (an object with `id` (an integer), `invoice_number?` (a string), `customerid?` (an integer), `create_date?` (a string), `due_date?` (a string), `v3_status?` (a string), `amount?` (an object with `amount?` (a string), `code?` (a string)), `updated?` (a string)))).

### `invoices.create`

`POST /invoices/invoices` · [docs](https://www.freshbooks.com/api/invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice` | body | an object with `customerid` (an integer), `create_date` (a string), `invoice_number?` (a string), `currency_code?` (a string), `notes?` (a string), `terms?` (a string), `po_number?` (a string), `due_offset_days?` (an integer), `lines?` (a list, each an object with `name?` (a string), `description?` (a string), `qty?` (a number), `unit_cost?` (an object with `amount?` (a string), `code?` (a string)), `taxName1?` (a string), `taxAmount1?` (a number), `taxName2?` (a string), `taxAmount2?` (a number)) | yes | customerid and create_date (YYYY-MM-DD) are required; a line unit_cost is an amount string and a currency code. |

Returns an object with `response` (an object with `result` (an object with `invoice` (an object with `id` (an integer), `invoice_number?` (a string), `customerid?` (an integer), `create_date?` (a string), `due_date?` (a string), `v3_status?` (a string), `amount?` (an object with `amount?` (a string), `code?` (a string)), `updated?` (a string)))).

### `bills.list`

`GET /bills/bills` · [docs](https://www.freshbooks.com/api/bills)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | At most 100. |

Returns an object with `response` (an object with `result` (an object with `bills` (a list, each an object with `id` (an integer), `bill_number?` (a string), `status?` (a string), `issue_date?` (a string), `due_date?` (a string), `currency_code?` (a string), `amount?` (an object with `amount?` (a string), `code?` (a string)), `updated_at?` (a string)))).

Paged (`page`): a walk reads the records at `response.result.bills`.

### `bills.get`

`GET /bills/bills/{billId}` · [docs](https://www.freshbooks.com/api/bills)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `billId` | path | an integer | yes |  |

Returns an object with `response` (an object with `result` (an object with `bill` (an object with `id` (an integer), `bill_number?` (a string), `status?` (a string), `issue_date?` (a string), `due_date?` (a string), `currency_code?` (a string), `amount?` (an object with `amount?` (a string), `code?` (a string)), `updated_at?` (a string)))).

### `items.list`

`GET /items/items` · [docs](https://www.freshbooks.com/api/items)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | At most 100. |

Returns an object with `response` (an object with `result` (an object with `items` (a list, each an object with `id` (an integer), `name?` (a string), `description?` (a string), `sku?` (a string), `unit_cost?` (an object with `amount?` (a string), `code?` (a string)), `vis_state?` (an integer), `updated?` (a string)))).

Paged (`page`): a walk reads the records at `response.result.items`.

### `taxes.list`

`GET /taxes/taxes` · [docs](https://www.freshbooks.com/api/taxes)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | At most 100. |

Returns an object with `response` (an object with `result` (an object with `taxes` (a list, each an object with `id` (an integer), `name?` (a string), `number?` (a string), `amount?` (a string), `compound?` (a boolean), `updated?` (a string)))).

Paged (`page`): a walk reads the records at `response.result.taxes`.
