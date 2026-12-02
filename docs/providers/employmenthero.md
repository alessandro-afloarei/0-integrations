# Employment Hero

Generated from [`src/catalogue/employmenthero.ts`](../../src/catalogue/employmenthero.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.employmenthero.com/api-references/authentication/obtain-access-token.md>
- Id: `employmenthero`, imported from `0-integrations/catalogue/employmenthero`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.employmenthero.com/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.employmenthero` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://oauth.employmenthero.com/oauth2/authorize`; the code is exchanged at `https://oauth.employmenthero.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “It reaches what your Employment Hero roles allow, within the permissions the app was registered with, which can include employees' dates of birth, addresses, bank accounts, pay and payslips, and UK national insurance numbers and taxpayer references.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/employmenthero`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.employmenthero.com/oauth2/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.organisations.list(…)`

`GET /v1/organisations` · [docs](<https://developer.employmenthero.com/api-references/organisation/get-organisations/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `country?` (a string).

Paged (`page`), read with `for await`.

### `api.employees.list(…)`

`GET /v1/organisations/{organisation_id}/employees` · [docs](<https://developer.employmenthero.com/api-references/employee/get-employees/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `account_email?` (a string), `first_name?` (a string), `last_name?` (a string), `job_title?` (a string), `status?` (a string), `start_date?` (a string), `termination_date?` (a string).

Paged (`page`), read with `for await`.

### `api.employees.get(…)`

`GET /v1/organisations/{organisation_id}/employees/{id}` · [docs](<https://developer.employmenthero.com/api-references/employee/get-employee/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `account_email?` (a string), `first_name?` (a string), `last_name?` (a string), `job_title?` (a string), `status?` (a string), `start_date?` (a string), `termination_date?` (a string)).

### `api.teams.list(…)`

`GET /v1/organisations/{organisation_id}/teams` · [docs](<https://developer.employmenthero.com/api-references/team/get-teams/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `status?` (a string).

Paged (`page`), read with `for await`.

### `api.workLocations.list(…)`

`GET /v1/organisations/{organisation_id}/work_locations` · [docs](<https://developer.employmenthero.com/api-references/work-location/get-work-locations/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `country?` (a string).

Paged (`page`), read with `for await`.

### `api.leaveRequests.list(…)`

`GET /v1/organisations/{organisation_id}/leave_requests` · [docs](<https://developer.employmenthero.com/api-references/leave-request/get-leave-requests/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |
| `start_date` | query | a string | no | YYYY-MM-DD. |
| `end_date` | query | a string | no | YYYY-MM-DD. |

Yields each record: an object with `id` (a string), `start_date?` (a string), `end_date?` (a string), `status?` (a string), `employee_id?` (a string), `leave_category_id?` (a string), `unit_type?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.leaveRequests.get(…)`

`GET /v1/organisations/{organisation_id}/leave_requests/{id}` · [docs](<https://developer.employmenthero.com/api-references/leave-request/get-leave-request/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `start_date?` (a string), `end_date?` (a string), `status?` (a string), `employee_id?` (a string), `leave_category_id?` (a string), `unit_type?` (a string), `updated_at?` (a string)).

### `api.leaveCategories.list(…)`

`GET /v1/organisations/{organisation_id}/leave_categories` · [docs](<https://developer.employmenthero.com/api-references/leave-category/get-leave-categories/v1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `unit_type?` (a string).

Paged (`page`), read with `for await`.
