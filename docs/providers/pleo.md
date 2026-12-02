# Pleo

Generated from [`src/catalogue/pleo.ts`](../../src/catalogue/pleo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.pleo.io/docs/current/integration-design/auth/oauth/getting-set-up/oauth-client-configuration>
- Id: `pleo`, imported from `0-integrations/catalogue/pleo`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://external.pleo.io`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.pleo` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.pleo.io/oauth/authorize`; the code is exchanged at `https://auth.pleo.io/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/pleo`.
- Scopes asked: `users:read`, `vendors:read`, `accounting-entries:read`, `company-balance:read`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.pleo.io/oauth/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.accounts.list(…)`

`GET /v1/companies/{companyId}/balance` · [docs](<https://developers.pleo.io/reference/company-balance/get-the-balance-for-a-company>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes |  |

Returns an object with `data` (an object with `companyId` (a string), `accounts` (a list, each an object with `id` (a string), `isPrimary` (a boolean), `balance` (any JSON value))).

### `api.transactions.list(…)`

`POST /v1/accounting-entries:search` · [docs](<https://developers.pleo.io/reference/accounting-entries/v1/search-accounting-entries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | a string | yes | The company the records belong to. |
| `limit` | query | an integer | no | The most records a page returns. |
| `includeDeleted` | body | a boolean | yes |  |

Yields each record: an object with `id` (a string), `companyId` (a string), `status` (a string), `family` (a string), `performedAt` (a string), `transactionValue` (any JSON value), `employeeId?` (a string), `merchant?` (any JSON value).

Paged (`cursor`), read with `for await`.

### `api.transactions.get(…)`

`GET /v1/accounting-entries/{accountingEntryId}` · [docs](<https://developers.pleo.io/reference/accounting-entries/v1/get-accounting-entry-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountingEntryId` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `companyId` (a string), `status` (a string), `family` (a string), `performedAt` (a string), `transactionValue` (any JSON value), `employeeId?` (a string), `merchant?` (any JSON value)), or `null` when it is not found.

### `api.users.list(…)`

`GET /v2/employees` · [docs](<https://developers.pleo.io/reference/employees/search-for-employees>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The most records a page returns. |
| `companyId` | query | a string | no |  |
| `email` | query | a string | no |  |

Yields each record: an object with `id` (a string), `companyId` (a string), `email` (a string), `firstName` (a string), `lastName` (a string), `isDeleted` (a boolean), `jobTitle?` (a string), `role?` (a string).

Paged (`cursor`), read with `for await`.

### `api.vendors.list(…)`

`POST /v1/vendors:search` · [docs](<https://developers.pleo.io/reference/external-vendors/fetches-vendors-by-search-criteria>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | a string | yes | The company the records belong to. |
| `limit` | query | an integer | no | The most records a page returns. |
| `name` | body | a string | no |  |

Yields each record: an object with `id` (a string), `companyId` (a string), `name` (a string), `state` (a string), `defaultCurrency` (a string), `country?` (a string), `taxRegistrationNumber?` (a string), `createdAt?` (a string).

Paged (`cursor`), read with `for await`.

### `api.vendors.get(…)`

`GET /v1/vendors/{id}` · [docs](<https://developers.pleo.io/reference/external-vendors/retrieves-a-vendor-in-pleo-by-its-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `companyId` (a string), `name` (a string), `state` (a string), `defaultCurrency` (a string), `country?` (a string), `taxRegistrationNumber?` (a string), `createdAt?` (a string)), or `null` when it is not found.
