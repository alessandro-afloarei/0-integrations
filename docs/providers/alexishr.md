# AlexisHR

Generated from [`src/catalogue/alexishr.ts`](../../src/catalogue/alexishr.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.simployer.com/>
- Import: `import { alexishr } from '0-integrations/catalogue/alexishr'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.alexishr.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access token | the user, secret | From Access Tokens in AlexisHR (app.alexishr.com/access-tokens). It has owner permission on the account. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.employees.list(…)`

`GET /employee` · [docs](<https://docs.simployer.com/#operation/getmanyEmployee>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds. |

Yields `{ id: string; active: boolean; updated: string; firstName?: string; lastName?: string; workEmail?: string; departmentId?: string; officeId?: string }`.

Paged (`offset`), read with `for await`.

### `api.employees.get(…)`

`GET /employee/{id}` · [docs](<https://docs.simployer.com/#operation/getEmployee>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; active: boolean; updated: string; firstName?: string; lastName?: string; workEmail?: string; departmentId?: string; officeId?: string } }` (or `null` on 404).

### `api.departments.list(…)`

`GET /department` · [docs](<https://docs.simployer.com/#operation/getmanyDepartment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds. |

Yields `{ id: string; companyId: string; name: string; parentId?: string; description?: string }`.

Paged (`offset`), read with `for await`.

### `api.offices.list(…)`

`GET /office` · [docs](<https://docs.simployer.com/#operation/getmanyOffice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds. |

Yields `{ id: string; companyId: string; name: string; timezone: string }`.

Paged (`offset`), read with `for await`.

### `api.leaves.list(…)`

`GET /leave` · [docs](<https://docs.simployer.com/#operation/getmanyLeave>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters[employeeId]` | query | `string` | no | One employee's id. |
| `limit` | query | `integer` | no | How many records a page holds. |

Yields `{ id: string; employeeId: string; typeId: string; status: string; duration: string; startDate: string; endDate: string; archived?: boolean }`.

Paged (`offset`), read with `for await`.

### `api.leaves.get(…)`

`GET /leave/{id}` · [docs](<https://docs.simployer.com/#operation/getLeave>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; employeeId: string; typeId: string; status: string; duration: string; startDate: string; endDate: string; archived?: boolean } }` (or `null` on 404).

### `api.leaveTypes.list(…)`

`GET /leave-type` · [docs](<https://docs.simployer.com/#operation/getmanyLeaveType>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds. |

Yields `{ id: string; name: string; kind: string; deductible: boolean; disabled: boolean; archived?: boolean }`.

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA256 of `{body}:{timestamp}` (base64) in `x-simployer-signature`.
Timestamp in `x-simployer-timestamp` (signed, age unchecked).
Deduped on body `eventId`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/alexishr`.
