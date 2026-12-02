# AlexisHR

Generated from [`src/catalogue/alexishr.ts`](../../src/catalogue/alexishr.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `alexishr`, imported from `0-integrations/catalogue/alexishr`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.simployer.com/
- Base URL: `https://api.alexishr.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | From Access Tokens in AlexisHR (app.alexishr.com/access-tokens). It has owner permission on the account. |

```ts
import { alexishr } from '0-integrations/catalogue/alexishr';

// In integrations({ ... }):
entries: [alexishr],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/alexishr.
const api = await app.open(alexishr, connectionId, owner);
const answer = await api?.employees.list();
```

## Operations

A key ending in `?` may be missing or null.

### `employees.list`

`GET /employee` · [docs](https://docs.simployer.com/#operation/getmanyEmployee)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds. |

Returns an object with `data` (a list, each an object with `id` (a string), `active` (a boolean), `updated` (a string), `firstName?` (a string), `lastName?` (a string), `workEmail?` (a string), `departmentId?` (a string), `officeId?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `employees.get`

`GET /employee/{id}` · [docs](https://docs.simployer.com/#operation/getEmployee)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `active` (a boolean), `updated` (a string), `firstName?` (a string), `lastName?` (a string), `workEmail?` (a string), `departmentId?` (a string), `officeId?` (a string)), or null when it is not found.

### `departments.list`

`GET /department` · [docs](https://docs.simployer.com/#operation/getmanyDepartment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds. |

Returns an object with `data` (a list, each an object with `id` (a string), `companyId` (a string), `name` (a string), `parentId?` (a string), `description?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `offices.list`

`GET /office` · [docs](https://docs.simployer.com/#operation/getmanyOffice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds. |

Returns an object with `data` (a list, each an object with `id` (a string), `companyId` (a string), `name` (a string), `timezone` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `leaves.list`

`GET /leave` · [docs](https://docs.simployer.com/#operation/getmanyLeave)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters[employeeId]` | query | a string | no | One employee's id. |
| `limit` | query | an integer | no | How many records a page holds. |

Returns an object with `data` (a list, each an object with `id` (a string), `employeeId` (a string), `typeId` (a string), `status` (a string), `duration` (a string), `startDate` (a string), `endDate` (a string), `archived?` (a boolean)).

Paged (`offset`): a walk reads the records at `data`.

### `leaves.get`

`GET /leave/{id}` · [docs](https://docs.simployer.com/#operation/getLeave)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `employeeId` (a string), `typeId` (a string), `status` (a string), `duration` (a string), `startDate` (a string), `endDate` (a string), `archived?` (a boolean)), or null when it is not found.

### `leaveTypes.list`

`GET /leave-type` · [docs](https://docs.simployer.com/#operation/getmanyLeaveType)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds. |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `kind` (a string), `deductible` (a boolean), `disabled` (a boolean), `archived?` (a boolean)).

Paged (`offset`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of `{body}:{timestamp}`, base64, in the `x-simployer-signature` header.
The timestamp, in the `x-simployer-timestamp` header, is signed, its age not compared.
Each delivery is deduped on `eventId`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/alexishr` once `webhooks: { secrets: { alexishr: secret } }` holds the secret.
