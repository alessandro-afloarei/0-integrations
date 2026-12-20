# Employment Hero

Generated from [`src/catalogue/employmenthero.ts`](../../src/catalogue/employmenthero.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.employmenthero.com/api-references/authentication/obtain-access-token.md>
- Import: `import { employmenthero } from '0-integrations/catalogue/employmenthero'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.employmenthero.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.employmenthero` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://oauth.employmenthero.com/oauth2/authorize`; the code is exchanged at `https://oauth.employmenthero.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “It reaches what your Employment Hero roles allow, within the permissions the app was registered with, which can include employees' dates of birth, addresses, bank accounts, pay and payslips, and UK national insurance numbers and taxpayer references.”

- Redirect URI: `<baseUrl>/callback/employmenthero`.
- Scopes: none.
- Refresh: `https://oauth.employmenthero.com/oauth2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.organisations.list(…)`

`GET /v1/organisations` · [docs](<https://developer.employmenthero.com/api-references/organisation/get-organisations/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `item_per_page` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; name?: string; country?: string }`.

Paged (`page`), read with `for await`.

### `api.employees.list(…)`

`GET /v1/organisations/{organisation_id}/employees` · [docs](<https://developer.employmenthero.com/api-references/employee/get-employees/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | `string` | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; account_email?: string; first_name?: string; last_name?: string; job_title?: string; status?: string; start_date?: string; termination_date?: string }`.

Paged (`page`), read with `for await`.

### `api.employees.get(…)`

`GET /v1/organisations/{organisation_id}/employees/{id}` · [docs](<https://developer.employmenthero.com/api-references/employee/get-employee/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | `string` | yes | An organisation's id, from organisations.list. |
| `id` | path | `string` | yes |  |

Returns `{ data: { id: string; account_email?: string; first_name?: string; last_name?: string; job_title?: string; status?: string; start_date?: string; termination_date?: string } }`.

### `api.teams.list(…)`

`GET /v1/organisations/{organisation_id}/teams` · [docs](<https://developer.employmenthero.com/api-references/team/get-teams/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | `string` | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; name?: string; status?: string }`.

Paged (`page`), read with `for await`.

### `api.workLocations.list(…)`

`GET /v1/organisations/{organisation_id}/work_locations` · [docs](<https://developer.employmenthero.com/api-references/work-location/get-work-locations/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | `string` | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; name?: string; country?: string }`.

Paged (`page`), read with `for await`.

### `api.leaveRequests.list(…)`

`GET /v1/organisations/{organisation_id}/leave_requests` · [docs](<https://developer.employmenthero.com/api-references/leave-request/get-leave-requests/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | `string` | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | `integer` | no | 20 by default, at most 100. |
| `start_date` | query | `string` | no | YYYY-MM-DD. |
| `end_date` | query | `string` | no | YYYY-MM-DD. |

Yields `{ id: string; start_date?: string; end_date?: string; status?: string; employee_id?: string; leave_category_id?: string; unit_type?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.leaveRequests.get(…)`

`GET /v1/organisations/{organisation_id}/leave_requests/{id}` · [docs](<https://developer.employmenthero.com/api-references/leave-request/get-leave-request/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | `string` | yes | An organisation's id, from organisations.list. |
| `id` | path | `string` | yes |  |

Returns `{ data: { id: string; start_date?: string; end_date?: string; status?: string; employee_id?: string; leave_category_id?: string; unit_type?: string; updated_at?: string } }`.

### `api.leaveCategories.list(…)`

`GET /v1/organisations/{organisation_id}/leave_categories` · [docs](<https://developer.employmenthero.com/api-references/leave-category/get-leave-categories/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | `string` | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; name?: string; unit_type?: string }`.

Paged (`page`), read with `for await`.
