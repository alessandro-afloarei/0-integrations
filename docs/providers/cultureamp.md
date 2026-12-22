# Culture Amp

Generated from [`src/catalogue/cultureamp.ts`](../../src/catalogue/cultureamp.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.api.cultureamp.com/docs/customer-guide-authentication.md>
- Import: `import { cultureamp } from '0-integrations/catalogue/cultureamp'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.cultureamp.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://api.cultureamp.com/v1/oauth2/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user | An API credential from Settings, then API, made by an Account Owner, with the employees-read and performance-evaluations-read permissions. |
| `clientSecret` | Client secret | the user, secret |  |

- Scopes: `target-entity:8ed17dce-9eca-4383-a9e1-54f82c362b6d:employees-read,performance-evaluations-read`.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.employees.list(…)`

`GET /employees` · [docs](<https://docs.api.cultureamp.com/reference/list-employees.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `employee_identifier` | query | `string` | no | The company's own employee id; it wins over `email`. |

Yields `{ id: string; name: string; employeeIdentifier?: string; email?: string; preferredName?: string; startDate?: string; endDate?: string; processedAt: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.employees.get(…)`

`GET /employees/{id}` · [docs](<https://docs.api.cultureamp.com/reference/get-employee.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; name: string; employeeIdentifier?: string; email?: string; preferredName?: string; startDate?: string; endDate?: string; processedAt: string } }` (or `null` on 404).

### `api.performanceCycles.list(…)`

`GET /performance-cycles` · [docs](<https://docs.api.cultureamp.com/reference/list-performance-cycles.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | `string` (`active`, `closed`, `ready`) | no |  |
| `after_date` | query | `string` | no | RFC 3339; records processed after it. |

Yields `{ id: string; name: string; state: string; createdAt: string; updatedAt: string; processedAt: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.managerReviews.list(…)`

`GET /manager-reviews` · [docs](<https://docs.api.cultureamp.com/reference/list-manager-reviews.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `after_date` | query | `string` | no | RFC 3339; records processed after it. |

Yields `{ managerReviewId: string; performanceCycleId?: string; employeeId: string; managerId?: string; status?: string; reviewAcknowledged?: boolean; completedAt?: string; updatedAt: string }`.

Paged (`nextUrl`), read with `for await`.
