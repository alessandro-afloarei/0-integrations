# Employment Hero

Generated from [`src/catalogue/employmenthero.ts`](../../src/catalogue/employmenthero.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `employmenthero`, imported from `0-integrations/catalogue/employmenthero`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.employmenthero.com/api-references/authentication/obtain-access-token.md
- Base URL: `https://api.employmenthero.com/api`

## Sign-in

### OAuth 2

The person consents at `https://oauth.employmenthero.com/oauth2/authorize`; the code is exchanged at `https://oauth.employmenthero.com/oauth2/token`.

Before consenting, the person reads: “It reaches what your Employment Hero roles allow, within the permissions the app was registered with, which can include employees' dates of birth, addresses, bank accounts, pay and payslips, and UK national insurance numbers and taxpayer references.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.employmenthero.com/oauth2/token`.
- Revoke: none declared.

```ts
import { employmenthero } from '0-integrations/catalogue/employmenthero';

// In integrations({ ... }):
entries: [employmenthero],
oauth: { employmenthero: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/employmenthero; the person starts with a form posted to https://app.example.com/api/integrations/connect/employmenthero.
const api = await app.open(employmenthero, connectionId, owner);
const answer = await api?.organisations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `organisations.list`

`GET /v1/organisations` · [docs](https://developer.employmenthero.com/api-references/organisation/get-organisations/v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `name?` (a string), `country?` (a string))).

Paged (`page`): a walk reads the records at `data.items`.

### `employees.list`

`GET /v1/organisations/{organisation_id}/employees` · [docs](https://developer.employmenthero.com/api-references/employee/get-employees/v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `account_email?` (a string), `first_name?` (a string), `last_name?` (a string), `job_title?` (a string), `status?` (a string), `start_date?` (a string), `termination_date?` (a string))).

Paged (`page`): a walk reads the records at `data.items`.

### `employees.get`

`GET /v1/organisations/{organisation_id}/employees/{id}` · [docs](https://developer.employmenthero.com/api-references/employee/get-employee/v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `account_email?` (a string), `first_name?` (a string), `last_name?` (a string), `job_title?` (a string), `status?` (a string), `start_date?` (a string), `termination_date?` (a string)).

### `teams.list`

`GET /v1/organisations/{organisation_id}/teams` · [docs](https://developer.employmenthero.com/api-references/team/get-teams/v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string))).

Paged (`page`): a walk reads the records at `data.items`.

### `workLocations.list`

`GET /v1/organisations/{organisation_id}/work_locations` · [docs](https://developer.employmenthero.com/api-references/work-location/get-work-locations/v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `name?` (a string), `country?` (a string))).

Paged (`page`): a walk reads the records at `data.items`.

### `leaveRequests.list`

`GET /v1/organisations/{organisation_id}/leave_requests` · [docs](https://developer.employmenthero.com/api-references/leave-request/get-leave-requests/v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |
| `start_date` | query | a string | no | YYYY-MM-DD. |
| `end_date` | query | a string | no | YYYY-MM-DD. |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `start_date?` (a string), `end_date?` (a string), `status?` (a string), `employee_id?` (a string), `leave_category_id?` (a string), `unit_type?` (a string), `updated_at?` (a string))).

Paged (`page`): a walk reads the records at `data.items`.

### `leaveRequests.get`

`GET /v1/organisations/{organisation_id}/leave_requests/{id}` · [docs](https://developer.employmenthero.com/api-references/leave-request/get-leave-request/v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `start_date?` (a string), `end_date?` (a string), `status?` (a string), `employee_id?` (a string), `leave_category_id?` (a string), `unit_type?` (a string), `updated_at?` (a string)).

### `leaveCategories.list`

`GET /v1/organisations/{organisation_id}/leave_categories` · [docs](https://developer.employmenthero.com/api-references/leave-category/get-leave-categories/v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organisation_id` | path | a string | yes | An organisation's id, from organisations.list. |
| `item_per_page` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `name?` (a string), `unit_type?` (a string))).

Paged (`page`): a walk reads the records at `data.items`.
