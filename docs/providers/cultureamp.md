# Culture Amp

Generated from [`src/catalogue/cultureamp.ts`](../../src/catalogue/cultureamp.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `cultureamp`, imported from `0-integrations/catalogue/cultureamp`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.api.cultureamp.com/docs/customer-guide-authentication.md
- Base URL: `https://api.cultureamp.com/v1`

## Sign-in

### Token

What the person enters is posted to `https://api.cultureamp.com/v1/oauth2/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | An API credential from Settings, then API, made by an Account Owner, with the employees-read and performance-evaluations-read permissions. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

```ts
import { cultureamp } from '0-integrations/catalogue/cultureamp';

// In integrations({ ... }):
entries: [cultureamp],

// The person's form posts { secret: { clientSecret }, values: { clientId } } to https://app.example.com/api/integrations/connect/cultureamp.
const api = await app.open(cultureamp, connectionId, owner);
const answer = await api?.employees.list();
```

## Operations

A key ending in `?` may be missing or null.

### `employees.list`

`GET /employees` · [docs](https://docs.api.cultureamp.com/reference/list-employees.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `employee_identifier` | query | a string | no | The company's own employee id; it wins over `email`. |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `employeeIdentifier?` (a string), `email?` (a string), `preferredName?` (a string), `startDate?` (a string), `endDate?` (a string), `processedAt` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `employees.get`

`GET /employees/{id}` · [docs](https://docs.api.cultureamp.com/reference/get-employee.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `name` (a string), `employeeIdentifier?` (a string), `email?` (a string), `preferredName?` (a string), `startDate?` (a string), `endDate?` (a string), `processedAt` (a string)), or null when it is not found.

### `performanceCycles.list`

`GET /performance-cycles` · [docs](https://docs.api.cultureamp.com/reference/list-performance-cycles.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | a string, one of `active`, `closed`, `ready` | no |  |
| `after_date` | query | a string | no | RFC 3339; records processed after it. |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `state` (a string), `createdAt` (a string), `updatedAt` (a string), `processedAt` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `managerReviews.list`

`GET /manager-reviews` · [docs](https://docs.api.cultureamp.com/reference/list-manager-reviews.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `after_date` | query | a string | no | RFC 3339; records processed after it. |

Returns an object with `data` (a list, each an object with `managerReviewId` (a string), `performanceCycleId?` (a string), `employeeId` (a string), `managerId?` (a string), `status?` (a string), `reviewAcknowledged?` (a boolean), `completedAt?` (a string), `updatedAt` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.
