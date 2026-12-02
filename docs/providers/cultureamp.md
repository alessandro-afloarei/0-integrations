# Culture Amp

Generated from [`src/catalogue/cultureamp.ts`](../../src/catalogue/cultureamp.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.api.cultureamp.com/docs/customer-guide-authentication.md>
- Id: `cultureamp`, imported from `0-integrations/catalogue/cultureamp`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.cultureamp.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://api.cultureamp.com/v1/oauth2/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | An API credential from Settings, then API, made by an Account Owner, with the employees-read and performance-evaluations-read permissions. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

- Scopes asked: `target-entity:8ed17dce-9eca-4383-a9e1-54f82c362b6d:employees-read,performance-evaluations-read`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.employees.list(…)`

`GET /employees` · [docs](<https://docs.api.cultureamp.com/reference/list-employees.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `employee_identifier` | query | a string | no | The company's own employee id; it wins over `email`. |

Yields each record: an object with `id` (a string), `name` (a string), `employeeIdentifier?` (a string), `email?` (a string), `preferredName?` (a string), `startDate?` (a string), `endDate?` (a string), `processedAt` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.employees.get(…)`

`GET /employees/{id}` · [docs](<https://docs.api.cultureamp.com/reference/get-employee.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `name` (a string), `employeeIdentifier?` (a string), `email?` (a string), `preferredName?` (a string), `startDate?` (a string), `endDate?` (a string), `processedAt` (a string)), or `null` when it is not found.

### `api.performanceCycles.list(…)`

`GET /performance-cycles` · [docs](<https://docs.api.cultureamp.com/reference/list-performance-cycles.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | a string, one of `active`, `closed`, `ready` | no |  |
| `after_date` | query | a string | no | RFC 3339; records processed after it. |

Yields each record: an object with `id` (a string), `name` (a string), `state` (a string), `createdAt` (a string), `updatedAt` (a string), `processedAt` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.managerReviews.list(…)`

`GET /manager-reviews` · [docs](<https://docs.api.cultureamp.com/reference/list-manager-reviews.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `after_date` | query | a string | no | RFC 3339; records processed after it. |

Yields each record: an object with `managerReviewId` (a string), `performanceCycleId?` (a string), `employeeId` (a string), `managerId?` (a string), `status?` (a string), `reviewAcknowledged?` (a boolean), `completedAt?` (a string), `updatedAt` (a string).

Paged (`nextUrl`), read with `for await`.
