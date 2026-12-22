# Kenjo

Generated from [`src/catalogue/kenjo.ts`](../../src/catalogue/kenjo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://kenjo.readme.io/reference/post_auth-login>
- Import: `import { kenjo } from '0-integrations/catalogue/kenjo'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://{apiHost}/api/v1/auth/login` for a short-lived token, sent in the `authorization` header and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the user | `api.kenjo.io` | `api.kenjo.io`, `sandbox-api.kenjo.io` | Production, or the sandbox; Kenjo's Customer Success activates the API for each. |
| `apiKey` | API key | the user, secret |  |  | Kenjo's Customer Success team activates the API first; then an admin generates a key under Settings, Integrations, API. It always reaches employees; enable the other collections you call, and leave the Confidential permission off. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.employees.list(…)`

`GET /employees` · [docs](<https://kenjo.readme.io/reference/get_employees>)

Returns `{ data: { _id: string; email?: string; externalId?: string; language?: string }[] }`.

### `api.employees.get(…)`

`GET /employees/{employeeId}` · [docs](<https://kenjo.readme.io/reference/get_employees-employeeid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `employeeId` | path | `string` | yes |

Returns `{ account: { _id: string; email?: string; isActive?: boolean }; personal?: { firstName?: string; lastName?: string }; work?: { departmentId?: string; officeId?: string; jobTitle?: string } }`.

### `api.departments.list(…)`

`GET /departments` · [docs](<https://kenjo.readme.io/reference/get_departments>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `name` | query | `string` | no |

Returns `{ _id: string; name?: string }[]`.

### `api.offices.list(…)`

`GET /offices` · [docs](<https://kenjo.readme.io/reference/get_offices>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `name` | query | `string` | no |

Returns `{ _id: string; name?: string; companyId?: string; city?: string; country?: string; activeForShiftplan?: boolean }[]`.

### `api.timeOffRequests.list(…)`

`GET /time-off/requests` · [docs](<https://kenjo.readme.io/reference/get_time-off-requests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | `string` | yes | YYYY-MM-DD, at most 92 days before `to`. |
| `to` | query | `string` | yes | YYYY-MM-DD. |
| `_userId` | query | `string` | no | One employee's `_id`. |
| `_timeOffTypeId` | query | `string` | no |  |
| `status` | query | `string` (`Approved`, `Declined`, `Cancelled`, `Pending`, `Submitted`, `Processed`, `CancelledAfterProcessed`, `InApproval`) | no |  |
| `limit` | query | `integer` | no | 25, 50 or 100; 50 by default. |

Yields `{ _id: string; _userId?: string; _timeOffTypeId?: string; status?: string; from?: string; to?: string; _createdAt?: string }`.

Paged (`page`), read with `for await`.

### `api.timeOffTypes.list(…)`

`GET /time-off/types` · [docs](<https://kenjo.readme.io/reference/get_time-off-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 25, 50 or 100; 50 by default. |

Yields `{ _id: string; name?: string }`.

Paged (`page`), read with `for await`.
