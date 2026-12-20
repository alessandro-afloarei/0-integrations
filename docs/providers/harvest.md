# Harvest

Generated from [`src/catalogue/harvest.ts`](../../src/catalogue/harvest.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://help.getharvest.com/api-v2/authentication-api/authentication/authentication/>
- Import: `import { harvest } from '0-integrations/catalogue/harvest'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.harvestapp.com/v2`
- Base `id`: `https://id.getharvest.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.harvest` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://id.getharvest.com/oauth2/authorize`; the code is exchanged at `https://id.getharvest.com/api/v2/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- `{accountId}`: kept at sign-in from the account lookup's answer at `accounts.0.id`.

- Redirect URI: `<baseUrl>/callback/harvest`.
- Scopes: none.
- Refresh: `https://id.getharvest.com/api/v2/oauth2/token`.
- Revoke: none declared.

### Key

Use `signInWith(harvest, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accountId` | Account ID | the user | One of the account IDs Harvest ID lists with your token. |
| `accessToken` | Personal access token | the user, secret | For your own account: a personal access token from the Developers section of Harvest ID. It reaches all your accounts. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.clients.list(…)`

`GET /clients` · [docs](<https://help.getharvest.com/api-v2/clients-api/clients/clients/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `is_active` | query | `boolean` | no |  |
| `updated_since` | query | `string` | no | An ISO 8601 date and time. |
| `per_page` | query | `integer` | no | 1 to 2000. |

Yields `{ id: integer; name?: string; is_active?: boolean; address?: string; currency?: string; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.clients.get(…)`

`GET /clients/{clientId}` · [docs](<https://help.getharvest.com/api-v2/clients-api/clients/clients/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `clientId` | path | `integer` | yes |

Returns `{ id: integer; name?: string; is_active?: boolean; address?: string; currency?: string; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.clients.create(…)`

`POST /clients` · [docs](<https://help.getharvest.com/api-v2/clients-api/clients/clients/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes |  |
| `address` | body | `string` | no | The physical address; may hold new lines. |
| `currency` | body | `string` | no | The client's currency code; the company's by default. |

Returns `{ id: integer; name?: string; is_active?: boolean; address?: string; currency?: string; created_at?: string; updated_at?: string }`.

### `api.clients.update(…)`

`PATCH /clients/{clientId}` · [docs](<https://help.getharvest.com/api-v2/clients-api/clients/clients/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientId` | path | `integer` | yes |  |
| `name` | body | `string` | no |  |
| `address` | body | `string` | no | The physical address; may hold new lines. |
| `currency` | body | `string` | no | The client's currency code; the company's by default. |

Returns `{ id: integer; name?: string; is_active?: boolean; address?: string; currency?: string; created_at?: string; updated_at?: string }`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://help.getharvest.com/api-v2/invoices-api/invoices/invoices/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `client_id` | query | `integer` | no |  |
| `state` | query | `string` (`draft`, `open`, `paid`, `closed`) | no |  |
| `from` | query | `string` | no | YYYY-MM-DD, on or after. |
| `to` | query | `string` | no | YYYY-MM-DD, on or before. |
| `updated_since` | query | `string` | no | An ISO 8601 date and time. |
| `per_page` | query | `integer` | no | 1 to 2000. |

Yields `{ id: integer; client?: { id?: integer; name?: string }; number?: string; subject?: string; state?: string; issue_date?: string; due_date?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{invoiceId}` · [docs](<https://help.getharvest.com/api-v2/invoices-api/invoices/invoices/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoiceId` | path | `integer` | yes |

Returns `{ id: integer; client?: { id?: integer; name?: string }; number?: string; subject?: string; state?: string; issue_date?: string; due_date?: string; updated_at?: string }` (or `null` on 404).

### `api.expenses.list(…)`

`GET /expenses` · [docs](<https://help.getharvest.com/api-v2/expenses-api/expenses/expenses/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `client_id` | query | `integer` | no |  |
| `is_billed` | query | `boolean` | no |  |
| `approval_status` | query | `string` (`unsubmitted`, `submitted`, `approved`) | no |  |
| `from` | query | `string` | no | YYYY-MM-DD, on or after. |
| `to` | query | `string` | no | YYYY-MM-DD, on or before. |
| `updated_since` | query | `string` | no | An ISO 8601 date and time. |
| `per_page` | query | `integer` | no | 1 to 2000. |

Yields `{ id: integer; client?: { id?: integer; name?: string }; notes?: string; spent_date?: string; approval_status?: string; is_billed?: boolean; expense_category?: { id?: integer; name?: string }; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.expenses.get(…)`

`GET /expenses/{expenseId}` · [docs](<https://help.getharvest.com/api-v2/expenses-api/expenses/expenses/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `expenseId` | path | `integer` | yes |

Returns `{ id: integer; client?: { id?: integer; name?: string }; notes?: string; spent_date?: string; approval_status?: string; is_billed?: boolean; expense_category?: { id?: integer; name?: string }; updated_at?: string }` (or `null` on 404).
