# HiBob

Generated from [`src/catalogue/hibob.ts`](../../src/catalogue/hibob.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://apidocs.hibob.com/reference/authorization.md>
- Import: `import { hibob } from '0-integrations/catalogue/hibob'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.hibob.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{serviceUserId}` and password `{serviceUserToken}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `serviceUserId` | Service user ID | the user | The service user's ID, shown when a Bob admin creates it. |
| `serviceUserToken` | Service user token | the user, secret | For your own Bob company: HiBob asks a company's own integrations to use service users, and apps other companies install to use its OAuth 2 for approved Marketplace partners, which this connection does not offer. A Bob admin creates the service user under Service Users and adds it to a permission group: it reads only what that group allows (View on the root, about, employment and work categories for the people search, and time off permissions), and where the group allows it can also create, update, terminate and invite employees, add and delete their salary entries, change their bank account entries, submit and cancel time off, and read, upload and delete documents. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.search(…)`

`POST /people/search` · [docs](<https://apidocs.hibob.com/reference/post_people-search.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `showInactive` | body | `boolean` | no | Also terminated and former employees. |

Returns `{ employees: { id: string; firstName?: string; surname?: string; displayName?: string; email?: string; work?: { title?: string; department?: string; site?: string } }[] }`.

### `api.timeOffRequests.list(…)`

`GET /timeoff/whosout` · [docs](<https://apidocs.hibob.com/reference/get_timeoff-whosout.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | `string` | yes | A date, YYYY-MM-DD. |
| `to` | query | `string` | yes | A date, YYYY-MM-DD. |
| `includePending` | query | `boolean` | no | Also requests not approved yet. |

Returns `{ outs: { requestId: integer; employeeId?: string; status?: string; type?: string; startDate?: string; endDate?: string; date?: string; employeeDisplayName?: string }[] }`.

### `api.timeOffRequests.get(…)`

`GET /timeoff/employees/{id}/requests/{requestId}` · [docs](<https://apidocs.hibob.com/reference/get_timeoff-employees-id-requests-requestid.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `requestId` | path | `integer` | yes |

Returns `{ requestId: integer; employeeId?: string; status?: string; type?: string; startDate?: string; endDate?: string; date?: string; createdOn?: string }` (or `null` on 404).

### `api.policyTypes.list(…)`

`GET /timeoff/policy-types` · [docs](<https://apidocs.hibob.com/reference/get_timeoff-policy-types.md>)

Returns `{ policyTypes: string[] }`.
