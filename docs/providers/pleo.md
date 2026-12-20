# Pleo

Generated from [`src/catalogue/pleo.ts`](../../src/catalogue/pleo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.pleo.io/docs/current/integration-design/auth/oauth/getting-set-up/oauth-client-configuration>
- Import: `import { pleo } from '0-integrations/catalogue/pleo'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://external.pleo.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.pleo` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.pleo.io/oauth/authorize`; the code is exchanged at `https://auth.pleo.io/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/pleo`.
- Scopes: `users:read`, `vendors:read`, `accounting-entries:read`, `company-balance:read`.
- Refresh: `https://auth.pleo.io/oauth/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /v1/companies/{companyId}/balance` · [docs](<https://developers.pleo.io/reference/company-balance/get-the-balance-for-a-company>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `companyId` | path | `string` | yes |

Returns `{ data: { companyId: string; accounts: { id: string; isPrimary: boolean; balance: unknown }[] } }`.

### `api.transactions.list(…)`

`POST /v1/accounting-entries:search` · [docs](<https://developers.pleo.io/reference/accounting-entries/v1/search-accounting-entries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | `string` | yes | The company the records belong to. |
| `limit` | query | `integer` | no | The most records a page returns. |
| `includeDeleted` | body | `boolean` | yes |  |

Yields `{ id: string; companyId: string; status: string; family: string; performedAt: string; transactionValue: unknown; employeeId?: string; merchant?: unknown }`.

Paged (`cursor`), read with `for await`.

### `api.transactions.get(…)`

`GET /v1/accounting-entries/{accountingEntryId}` · [docs](<https://developers.pleo.io/reference/accounting-entries/v1/get-accounting-entry-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `accountingEntryId` | path | `string` | yes |

Returns `{ data: { id: string; companyId: string; status: string; family: string; performedAt: string; transactionValue: unknown; employeeId?: string; merchant?: unknown } }` (or `null` on 404).

### `api.users.list(…)`

`GET /v2/employees` · [docs](<https://developers.pleo.io/reference/employees/search-for-employees>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The most records a page returns. |
| `companyId` | query | `string` | no |  |
| `email` | query | `string` | no |  |

Yields `{ id: string; companyId: string; email: string; firstName: string; lastName: string; isDeleted: boolean; jobTitle?: string; role?: string }`.

Paged (`cursor`), read with `for await`.

### `api.vendors.list(…)`

`POST /v1/vendors:search` · [docs](<https://developers.pleo.io/reference/external-vendors/fetches-vendors-by-search-criteria>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | `string` | yes | The company the records belong to. |
| `limit` | query | `integer` | no | The most records a page returns. |
| `name` | body | `string` | no |  |

Yields `{ id: string; companyId: string; name: string; state: string; defaultCurrency: string; country?: string; taxRegistrationNumber?: string; createdAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.vendors.get(…)`

`GET /v1/vendors/{id}` · [docs](<https://developers.pleo.io/reference/external-vendors/retrieves-a-vendor-in-pleo-by-its-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; companyId: string; name: string; state: string; defaultCurrency: string; country?: string; taxRegistrationNumber?: string; createdAt?: string } }` (or `null` on 404).
