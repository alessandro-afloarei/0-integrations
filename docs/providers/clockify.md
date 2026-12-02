# Clockify

Generated from [`src/catalogue/clockify.ts`](../../src/catalogue/clockify.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `clockify`, imported from `0-integrations/catalogue/clockify`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.clockify.me/#section/Authentication
- Base URL: `https://{apiHost}/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.clockify.me` | `api.clockify.me`, `euc1.clockify.me`, `use2.clockify.me`, `euw2.clockify.me`, `apse2.clockify.me` | Where the workspace's data is: the global host, or the EU (Germany), USA, UK or AU regional host. |
| `apiKey` | API key | the person, secret |  |  | A key from Manage API keys in the Advanced tab of your Profile settings; a workspace on a subdomain needs a key generated for that workspace. It acts as you, with your role in each workspace. A Free workspace is limited to 30 requests an hour. |

```ts
import { clockify } from '0-integrations/catalogue/clockify';

// In integrations({ ... }):
entries: [clockify],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/clockify.
const api = await app.open(clockify, connectionId, owner);
const answer = await api?.workspaces.list();
```

## Operations

A key ending in `?` may be missing or null.

### `workspaces.list`

`GET /workspaces` · [docs](https://docs.clockify.me/#tag/Workspace/operation/getWorkspacesOfUser)

Returns a list, each an object with `id` (a string), `name?` (a string).

### `users.list`

`GET /workspaces/{workspaceId}/users` · [docs](https://docs.clockify.me/#tag/User/operation/getUsersOfWorkspace)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | a string | yes |  |
| `include-roles` | query | a string | yes | true adds each user's manager role; the page marks it required, false by default. |
| `email` | query | a string | no |  |
| `name` | query | a string | no |  |
| `status` | query | a string, one of `PENDING`, `ACTIVE`, `DECLINED`, `INACTIVE`, `ALL` | no |  |
| `page-size` | query | an integer | no | Page size; 50 by default. |

Returns a list, each an object with `id` (a string), `name?` (a string), `email?` (a string), `status?` (a string), `activeWorkspace?` (a string), `defaultWorkspace?` (a string).

Paged (`page`): a walk reads each answer.

### `projects.list`

`GET /workspaces/{workspaceId}/projects` · [docs](https://docs.clockify.me/#tag/Project/operation/getProjects)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | a string | yes |  |
| `name` | query | a string | no |  |
| `archived` | query | a boolean | no | true lists archived projects only; left out, both. |
| `page-size` | query | an integer | no | Page size; 50 by default. |

Returns a list, each an object with `id` (a string), `name?` (a string), `archived?` (a boolean), `billable?` (a boolean), `public?` (a boolean), `workspaceId?` (a string).

Paged (`page`): a walk reads each answer.

### `clients.list`

`GET /workspaces/{workspaceId}/clients` · [docs](https://docs.clockify.me/#tag/Client/operation/getClients)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | a string | yes |  |
| `name` | query | a string | no |  |
| `archived` | query | a string | no | Whether to include archived clients. |
| `page-size` | query | an integer | no | Page size; 50 by default. |

Returns a list, each an object with `id` (a string), `name?` (a string), `archived?` (a boolean), `workspaceId?` (a string).

Paged (`page`): a walk reads each answer.

### `timeEntries.list`

`GET /workspaces/{workspaceId}/user/{userId}/time-entries` · [docs](https://docs.clockify.me/#tag/Time-entry/operation/getTimeEntries)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | a string | yes |  |
| `userId` | path | a string | yes |  |
| `start` | query | a string | no | yyyy-MM-ddThh:mm:ssZ. |
| `end` | query | a string | no | yyyy-MM-ddThh:mm:ssZ. |
| `project` | query | a string | no | A project id. |
| `description` | query | a string | no | A term searched in the descriptions. |
| `page-size` | query | an integer | no | Page size; 50 by default. |

Returns a list, each an object with `id` (a string), `description?` (a string), `projectId?` (a string), `taskId?` (a string), `userId?` (a string), `billable?` (a boolean), `type?` (a string), `timeInterval?` (an object with `start?` (a string), `end?` (a string), `duration?` (a string)).

Paged (`page`): a walk reads each answer.

### `timeEntries.get`

`GET /workspaces/{workspaceId}/time-entries/{id}` · [docs](https://docs.clockify.me/#tag/Time-entry/operation/getTimeEntry)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | a string | yes |  |
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `description?` (a string), `projectId?` (a string), `taskId?` (a string), `userId?` (a string), `billable?` (a boolean), `type?` (a string), `timeInterval?` (an object with `start?` (a string), `end?` (a string), `duration?` (a string)).

### `timeEntries.create`

`POST /workspaces/{workspaceId}/time-entries` · [docs](https://docs.clockify.me/#tag/Time-entry/operation/createTimeEntry)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | a string | yes |  |
| `description` | body | a string | no |  |
| `start` | body | a string | no | yyyy-MM-ddThh:mm:ssZ, in UTC. |
| `end` | body | a string | no | yyyy-MM-ddThh:mm:ssZ, in UTC. |
| `projectId` | body | a string | no |  |
| `taskId` | body | a string | no |  |
| `billable` | body | a boolean | no |  |
| `tagIds` | body | a list, each a string | no |  |
| `type` | body | a string, one of `REGULAR`, `BREAK` | no |  |

Returns an object with `id` (a string), `description?` (a string), `projectId?` (a string), `taskId?` (a string), `userId?` (a string), `billable?` (a boolean), `type?` (a string), `timeInterval?` (an object with `start?` (a string), `end?` (a string), `duration?` (a string)).

### `timeOffRequests.list`

`POST /workspaces/{workspaceId}/time-off/requests` · [docs](https://docs.clockify.me/#tag/Time-Off/operation/getTimeOffRequest)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | a string | yes |  |
| `start` | body | a string | no | With end, periods within the range; both or neither. |
| `end` | body | a string | no | With start, periods within the range; both or neither. |
| `statuses` | body | a list, each a string | no | PENDING, APPROVED, REJECTED or ALL. |
| `users` | body | a list, each a string | no | User ids; none lists every user's requests. |
| `pageSize` | body | an integer | no | Page size; 50 by default. |

Returns an object with `count?` (an integer), `requests` (a list, each an object with `id` (a string), `userId?` (a string), `policyId?` (a string), `status?` (an object with `statusType?` (a string)), `timeOffPeriod?` (an object with `period?` (an object with `start?` (a string), `end?` (a string))), `timeUnit?` (a string), `createdAt?` (a string)).

Paged (`page`): a walk reads the records at `requests`.

### `timeOffPolicies.list`

`GET /workspaces/{workspaceId}/time-off/policies` · [docs](https://docs.clockify.me/#tag/Policy/operation/findPoliciesForWorkspace)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | a string | yes |  |
| `name` | query | a string | no |  |
| `status` | query | a string, one of `ACTIVE`, `ARCHIVED`, `ALL` | no |  |
| `page-size` | query | an integer | no | Page size; 50 by default. |

Returns a list, each an object with `id` (a string), `name?` (a string), `archived?` (a boolean), `timeUnit?` (a string), `approve?` (an object with `requiresApproval?` (a boolean)).

Paged (`page`): a walk reads each answer.

### `assignments.list`

`GET /workspaces/{workspaceId}/scheduling/assignments/all` · [docs](https://docs.clockify.me/#tag/Scheduling/operation/getAllAssignments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | a string | yes |  |
| `start` | query | a string | yes | yyyy-MM-ddThh:mm:ssZ. |
| `end` | query | a string | yes | yyyy-MM-ddThh:mm:ssZ. |
| `page-size` | query | an integer | no | Page size; 50 by default. |

Returns a list, each an object with `id` (a string), `userId?` (a string), `projectId?` (a string), `period?` (an object with `start?` (a string), `end?` (a string)), `startTime?` (a string), `hoursPerDay?` (a number), `billable?` (a boolean).

Paged (`page`): a walk reads each answer.
