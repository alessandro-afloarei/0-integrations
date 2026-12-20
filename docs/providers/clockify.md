# Clockify

Generated from [`src/catalogue/clockify.ts`](../../src/catalogue/clockify.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.clockify.me/#section/Authentication>
- Import: `import { clockify } from '0-integrations/catalogue/clockify'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.clockify.me` | `api.clockify.me`, `euc1.clockify.me`, `use2.clockify.me`, `euw2.clockify.me`, `apse2.clockify.me` | Where the workspace's data is: the global host, or the EU (Germany), USA, UK or AU regional host. |
| `apiKey` | API key | the user, secret |  |  | A key from Manage API keys in the Advanced tab of your Profile settings; a workspace on a subdomain needs a key generated for that workspace. It acts as you, with your role in each workspace. A Free workspace is limited to 30 requests an hour. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.workspaces.list(…)`

`GET /workspaces` · [docs](<https://docs.clockify.me/#tag/Workspace/operation/getWorkspacesOfUser>)

Returns `{ id: string; name?: string }[]`.

### `api.users.list(…)`

`GET /workspaces/{workspaceId}/users` · [docs](<https://docs.clockify.me/#tag/User/operation/getUsersOfWorkspace>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `string` | yes |  |
| `include-roles` | query | `string` | yes | true adds each user's manager role; the page marks it required, false by default. |
| `email` | query | `string` | no |  |
| `name` | query | `string` | no |  |
| `status` | query | `string` (`PENDING`, `ACTIVE`, `DECLINED`, `INACTIVE`, `ALL`) | no |  |
| `page-size` | query | `integer` | no | Page size; 50 by default. |

Yields `{ id: string; name?: string; email?: string; status?: string; activeWorkspace?: string; defaultWorkspace?: string }`.

Paged (`page`), read with `for await`.

### `api.projects.list(…)`

`GET /workspaces/{workspaceId}/projects` · [docs](<https://docs.clockify.me/#tag/Project/operation/getProjects>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `string` | yes |  |
| `name` | query | `string` | no |  |
| `archived` | query | `boolean` | no | true lists archived projects only; left out, both. |
| `page-size` | query | `integer` | no | Page size; 50 by default. |

Yields `{ id: string; name?: string; archived?: boolean; billable?: boolean; public?: boolean; workspaceId?: string }`.

Paged (`page`), read with `for await`.

### `api.clients.list(…)`

`GET /workspaces/{workspaceId}/clients` · [docs](<https://docs.clockify.me/#tag/Client/operation/getClients>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `string` | yes |  |
| `name` | query | `string` | no |  |
| `archived` | query | `string` | no | Whether to include archived clients. |
| `page-size` | query | `integer` | no | Page size; 50 by default. |

Yields `{ id: string; name?: string; archived?: boolean; workspaceId?: string }`.

Paged (`page`), read with `for await`.

### `api.timeEntries.list(…)`

`GET /workspaces/{workspaceId}/user/{userId}/time-entries` · [docs](<https://docs.clockify.me/#tag/Time-entry/operation/getTimeEntries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `string` | yes |  |
| `userId` | path | `string` | yes |  |
| `start` | query | `string` | no | yyyy-MM-ddThh:mm:ssZ. |
| `end` | query | `string` | no | yyyy-MM-ddThh:mm:ssZ. |
| `project` | query | `string` | no | A project id. |
| `description` | query | `string` | no | A term searched in the descriptions. |
| `page-size` | query | `integer` | no | Page size; 50 by default. |

Yields `{ id: string; description?: string; projectId?: string; taskId?: string; userId?: string; billable?: boolean; type?: string; timeInterval?: { start?: string; end?: string; duration?: string } }`.

Paged (`page`), read with `for await`.

### `api.timeEntries.get(…)`

`GET /workspaces/{workspaceId}/time-entries/{id}` · [docs](<https://docs.clockify.me/#tag/Time-entry/operation/getTimeEntry>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `workspaceId` | path | `string` | yes |
| `id` | path | `string` | yes |

Returns `{ id: string; description?: string; projectId?: string; taskId?: string; userId?: string; billable?: boolean; type?: string; timeInterval?: { start?: string; end?: string; duration?: string } }`.

### `api.timeEntries.create(…)`

`POST /workspaces/{workspaceId}/time-entries` · [docs](<https://docs.clockify.me/#tag/Time-entry/operation/createTimeEntry>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `string` | yes |  |
| `description` | body | `string` | no |  |
| `start` | body | `string` | no | yyyy-MM-ddThh:mm:ssZ, in UTC. |
| `end` | body | `string` | no | yyyy-MM-ddThh:mm:ssZ, in UTC. |
| `projectId` | body | `string` | no |  |
| `taskId` | body | `string` | no |  |
| `billable` | body | `boolean` | no |  |
| `tagIds` | body | `string[]` | no |  |
| `type` | body | `string` (`REGULAR`, `BREAK`) | no |  |

Returns `{ id: string; description?: string; projectId?: string; taskId?: string; userId?: string; billable?: boolean; type?: string; timeInterval?: { start?: string; end?: string; duration?: string } }`.

### `api.timeOffRequests.list(…)`

`POST /workspaces/{workspaceId}/time-off/requests` · [docs](<https://docs.clockify.me/#tag/Time-Off/operation/getTimeOffRequest>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `string` | yes |  |
| `start` | body | `string` | no | With end, periods within the range; both or neither. |
| `end` | body | `string` | no | With start, periods within the range; both or neither. |
| `statuses` | body | `string[]` | no | PENDING, APPROVED, REJECTED or ALL. |
| `users` | body | `string[]` | no | User ids; none lists every user's requests. |
| `pageSize` | body | `integer` | no | Page size; 50 by default. |

Yields `{ id: string; userId?: string; policyId?: string; status?: { statusType?: string }; timeOffPeriod?: { period?: { start?: string; end?: string } }; timeUnit?: string; createdAt?: string }`.

Paged (`page`), read with `for await`.

### `api.timeOffPolicies.list(…)`

`GET /workspaces/{workspaceId}/time-off/policies` · [docs](<https://docs.clockify.me/#tag/Policy/operation/findPoliciesForWorkspace>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `string` | yes |  |
| `name` | query | `string` | no |  |
| `status` | query | `string` (`ACTIVE`, `ARCHIVED`, `ALL`) | no |  |
| `page-size` | query | `integer` | no | Page size; 50 by default. |

Yields `{ id: string; name?: string; archived?: boolean; timeUnit?: string; approve?: { requiresApproval?: boolean } }`.

Paged (`page`), read with `for await`.

### `api.assignments.list(…)`

`GET /workspaces/{workspaceId}/scheduling/assignments/all` · [docs](<https://docs.clockify.me/#tag/Scheduling/operation/getAllAssignments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `string` | yes |  |
| `start` | query | `string` | yes | yyyy-MM-ddThh:mm:ssZ. |
| `end` | query | `string` | yes | yyyy-MM-ddThh:mm:ssZ. |
| `page-size` | query | `integer` | no | Page size; 50 by default. |

Yields `{ id: string; userId?: string; projectId?: string; period?: { start?: string; end?: string }; startTime?: string; hoursPerDay?: number; billable?: boolean }`.

Paged (`page`), read with `for await`.
