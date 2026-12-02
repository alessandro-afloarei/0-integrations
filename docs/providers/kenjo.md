# Kenjo

Generated from [`src/catalogue/kenjo.ts`](../../src/catalogue/kenjo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `kenjo`, imported from `0-integrations/catalogue/kenjo`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://kenjo.readme.io/reference/post_auth-login
- Base URL: `https://{apiHost}/api/v1`

## Sign-in

### Token

What the person enters is posted to `https://{apiHost}/api/v1/auth/login` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `api.kenjo.io` | `api.kenjo.io`, `sandbox-api.kenjo.io` | Production, or the sandbox; Kenjo's Customer Success activates the API for each. |
| `apiKey` | API key | the person, secret |  |  | Kenjo's Customer Success team activates the API first; then an admin generates a key under Settings, Integrations, API. It always reaches employees; enable the other collections you call, and leave the Confidential permission off. |

```ts
import { kenjo } from '0-integrations/catalogue/kenjo';

// In integrations({ ... }):
entries: [kenjo],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/kenjo.
const api = await app.open(kenjo, connectionId, owner);
const answer = await api?.employees.list();
```

## Operations

A key ending in `?` may be missing or null.

### `employees.list`

`GET /employees` · [docs](https://kenjo.readme.io/reference/get_employees)

Returns an object with `data` (a list, each an object with `_id` (a string), `email?` (a string), `externalId?` (a string), `language?` (a string)).

### `employees.get`

`GET /employees/{employeeId}` · [docs](https://kenjo.readme.io/reference/get_employees-employeeid)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employeeId` | path | a string | yes |  |

Returns an object with `account` (an object with `_id` (a string), `email?` (a string), `isActive?` (a boolean)), `personal?` (an object with `firstName?` (a string), `lastName?` (a string)), `work?` (an object with `departmentId?` (a string), `officeId?` (a string), `jobTitle?` (a string)).

### `departments.list`

`GET /departments` · [docs](https://kenjo.readme.io/reference/get_departments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no |  |

Returns a list, each an object with `_id` (a string), `name?` (a string).

### `offices.list`

`GET /offices` · [docs](https://kenjo.readme.io/reference/get_offices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no |  |

Returns a list, each an object with `_id` (a string), `name?` (a string), `companyId?` (a string), `city?` (a string), `country?` (a string), `activeForShiftplan?` (a boolean).

### `timeOffRequests.list`

`GET /time-off/requests` · [docs](https://kenjo.readme.io/reference/get_time-off-requests)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | a string | yes | YYYY-MM-DD, at most 92 days before `to`. |
| `to` | query | a string | yes | YYYY-MM-DD. |
| `_userId` | query | a string | no | One employee's `_id`. |
| `_timeOffTypeId` | query | a string | no |  |
| `status` | query | a string, one of `Approved`, `Declined`, `Cancelled`, `Pending`, `Submitted`, `Processed`, `CancelledAfterProcessed`, `InApproval` | no |  |
| `limit` | query | an integer | no | 25, 50 or 100; 50 by default. |

Returns an object with `data` (a list, each an object with `_id` (a string), `_userId?` (a string), `_timeOffTypeId?` (a string), `status?` (a string), `from?` (a string), `to?` (a string), `_createdAt?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `timeOffTypes.list`

`GET /time-off/types` · [docs](https://kenjo.readme.io/reference/get_time-off-types)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 25, 50 or 100; 50 by default. |

Returns an object with `data` (a list, each an object with `_id` (a string), `name?` (a string)).

Paged (`page`): a walk reads the records at `data`.
