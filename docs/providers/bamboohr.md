# BambooHR

Generated from [`src/catalogue/bamboohr.ts`](../../src/catalogue/bamboohr.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://documentation.bamboohr.com/docs/getting-started.md>
- Import: `import { bamboohr } from '0-integrations/catalogue/bamboohr'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{companyDomain}.bamboohr.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.bamboohr` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{companyDomain}.bamboohr.com/authorize.php`; the code is exchanged at `https://{companyDomain}.bamboohr.com/token.php?request=token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `companyDomain` | Company domain | the user | The part of your BambooHR address before .bamboohr.com: mycompany for mycompany.bamboohr.com. |

- Redirect URI: `<baseUrl>/callback/bamboohr`.
- Scopes: `company:info`, `employee`, `time_off`, `time_off:requests`, `time_off:requests.write`, `offline_access`.
- Refresh: `https://{companyDomain}.bamboohr.com/token.php?request=token`.
- Revoke: none declared.

### Key

Use `signInWith(bamboohr, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and password `x`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `companyDomain` | Company domain | the user | The part of your BambooHR address before .bamboohr.com: mycompany for mycompany.bamboohr.com. |
| `apiKey` | API key | the user, secret | For your own company: BambooHR's developer terms allow API keys only for a customer's own internal systems, and an app for other companies signs in with OAuth. Find it under API Keys in the menu under your name; it reads what your BambooHR user can. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.employees.list(…)`

`GET /employees` · [docs](<https://documentation.bamboohr.com/reference/list-employees.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[limit]` | query | `integer` | no | 250 by default, at most 2500. |

Yields `{ employeeId: string; firstName?: string; lastName?: string; preferredName?: string; jobTitleName?: string; status?: string }`.

Paged (`cursor`), read with `for await`.

### `api.employees.get(…)`

`GET /employees/{id}` · [docs](<https://documentation.bamboohr.com/reference/get-employee.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `fields` | query | `"firstName,lastName,workEmail"` | yes | The fields the entry reads: without fields the answer holds only the id. |

Returns `{ id: string; firstName?: string; lastName?: string; workEmail?: string }` (or `null` on 404).

### `api.timeOffRequests.list(…)`

`GET /time-off/requests` · [docs](<https://documentation.bamboohr.com/reference/list-time-off-requests-v1.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `pageSize` | query | `integer` | no |

Yields `{ id: integer; employeeId?: integer; categoryId?: integer; startDate?: string; endDate?: string; unit?: string; status?: string; requestedAt?: string }`.

Paged (`page`), read with `for await`.

### `api.timeOffRequests.get(…)`

`GET /time-off/requests/{id}` · [docs](<https://documentation.bamboohr.com/reference/get-time-off-request.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; employeeId?: integer; categoryId?: integer; startDate?: string; endDate?: string; unit?: string; status?: string; requestedAt?: string }` (or `null` on 404).

### `api.timeOffRequests.create(…)`

`POST /time-off/requests` · [docs](<https://documentation.bamboohr.com/reference/create-time-off-request-v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employeeId` | body | `integer` | yes |  |
| `categoryId` | body | `integer` | yes | A time off type's id. |
| `startDate` | body | `string` | yes | YYYY-MM-DD. |
| `endDate` | body | `string` | yes | YYYY-MM-DD, inclusive. |
| `amount` | body | `number` | yes | The whole range's amount in the type's unit, split evenly across its days with default hours. |
| `employeeNote` | body | `string` | no | At most 1024 characters. |

Returns `{ id: integer; employeeId?: integer; categoryId?: integer; startDate?: string; endDate?: string; unit?: string; status?: string; requestedAt?: string }`.

### `api.timeOffTypes.list(…)`

`GET /meta/time_off/types` · [docs](<https://documentation.bamboohr.com/reference/list-time-off-types.md>)

Returns `{ timeOffTypes: { id: string; name?: string; units?: string }[] }`.
