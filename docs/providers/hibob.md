# HiBob

Generated from [`src/catalogue/hibob.ts`](../../src/catalogue/hibob.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `hibob`, imported from `0-integrations/catalogue/hibob`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://apidocs.hibob.com/reference/authorization.md
- Base URL: `https://api.hibob.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `serviceUserId` | Service user ID | the person |  |  | The service user's ID, shown when a Bob admin creates it. |
| `serviceUserToken` | Service user token | the person, secret |  |  | For your own Bob company: HiBob asks a company's own integrations to use service users, and apps other companies install to use its OAuth 2 for approved Marketplace partners, which this connection does not offer. A Bob admin creates the service user under Service Users and adds it to a permission group: it reads only what that group allows (View on the root, about, employment and work categories for the people search, and time off permissions), and where the group allows it can also create, update, terminate and invite employees, add and delete their salary entries, change their bank account entries, submit and cancel time off, and read, upload and delete documents. |

```ts
import { hibob } from '0-integrations/catalogue/hibob';

// In integrations({ ... }):
entries: [hibob],

// The person's form posts { secret: { serviceUserToken }, values: { serviceUserId } } to https://app.example.com/api/integrations/connect/hibob.
const api = await app.open(hibob, connectionId, owner);
const answer = await api?.people.search();
```

## Operations

A key ending in `?` may be missing or null.

### `people.search`

`POST /people/search` · [docs](https://apidocs.hibob.com/reference/post_people-search.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `showInactive` | body | a boolean | no | Also terminated and former employees. |

Returns an object with `employees` (a list, each an object with `id` (a string), `firstName?` (a string), `surname?` (a string), `displayName?` (a string), `email?` (a string), `work?` (an object with `title?` (a string), `department?` (a string), `site?` (a string))).

### `timeOffRequests.list`

`GET /timeoff/whosout` · [docs](https://apidocs.hibob.com/reference/get_timeoff-whosout.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | a string | yes | A date, YYYY-MM-DD. |
| `to` | query | a string | yes | A date, YYYY-MM-DD. |
| `includePending` | query | a boolean | no | Also requests not approved yet. |

Returns an object with `outs` (a list, each an object with `requestId` (an integer), `employeeId?` (a string), `status?` (a string), `type?` (a string), `startDate?` (a string), `endDate?` (a string), `date?` (a string), `employeeDisplayName?` (a string)).

### `timeOffRequests.get`

`GET /timeoff/employees/{id}/requests/{requestId}` · [docs](https://apidocs.hibob.com/reference/get_timeoff-employees-id-requests-requestid.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `requestId` | path | an integer | yes |  |

Returns an object with `requestId` (an integer), `employeeId?` (a string), `status?` (a string), `type?` (a string), `startDate?` (a string), `endDate?` (a string), `date?` (a string), `createdOn?` (a string), or null when it is not found.

### `policyTypes.list`

`GET /timeoff/policy-types` · [docs](https://apidocs.hibob.com/reference/get_timeoff-policy-types.md)

Returns an object with `policyTypes` (a list, each a string).
