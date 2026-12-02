# Gusto

Generated from [`src/catalogue/gusto.ts`](../../src/catalogue/gusto.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.gusto.com/app-integrations/docs/oauth2>
- Id: `gusto`, imported from `0-integrations/catalogue/gusto`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.gusto.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.gusto` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.gusto.com/oauth/authorize`; the code is exchanged at `https://api.gusto.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “It can read employees' dates of birth and home addresses, and their wage garnishments, such as court-ordered payments for child support or back taxes.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/gusto`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.gusto.com/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://api.gusto.com/oauth/revoke`, with the access token; `{clientId}` is the app's OAuth client id.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.employees.list(…)`

`GET /v1/companies/{company_id}/employees` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-companies-company_id-employees>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | a string | yes | The company's UUID. |
| `terminated` | query | a boolean | no | Those terminated, or scheduled to be. |
| `onboarded` | query | a boolean | no | Those who completed onboarding. |
| `search_term` | query | a string | no | A string to search for in the names. |
| `location_uuid` | query | a string | no | A primary work location's UUID. |
| `per` | query | an integer | no | 25 by default. |

Yields each record: an object with `uuid` (a string), `first_name` (a string), `last_name` (a string), `work_email?` (a string), `title?` (a string), `department_uuid?` (a string), `manager_uuid?` (a string), `terminated?` (a boolean).

Paged (`page`), read with `for await`.

### `api.employees.get(…)`

`GET /v1/employees/{employee_id}` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-employees>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employee_id` | path | a string | yes |  |

Returns an object with `uuid` (a string), `first_name` (a string), `last_name` (a string), `work_email?` (a string), `title?` (a string), `department_uuid?` (a string), `manager_uuid?` (a string), `terminated?` (a boolean), or `null` when it is not found.

### `api.departments.list(…)`

`GET /v1/companies/{company_uuid}/departments` · [docs](<https://docs.gusto.com/app-integrations/reference/get-companies-departments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_uuid` | path | a string | yes | The company's UUID. |

Returns a list, each an object with `uuid` (a string), `title?` (a string), `company_uuid?` (a string).

### `api.locations.list(…)`

`GET /v1/companies/{company_id}/locations` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-companies-company_id-locations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | a string | yes | The company's UUID. |
| `per` | query | an integer | no | 25 by default. |

Yields each record: an object with `uuid` (a string), `city?` (a string), `state?` (a string), `country?` (a string), `active?` (a boolean).

Paged (`page`), read with `for await`.

### `api.timeOffRequests.list(…)`

`GET /v1/companies/{company_id}/time_off_requests` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-companies-company_id-time_off_requests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | a string | yes | The company's UUID. |
| `start_date` | query | a string | no | Requests starting on or after this date (YYYY-MM-DD). |
| `end_date` | query | a string | no | Requests ending on or before this date (YYYY-MM-DD). |

Returns a list, each an object with `uuid` (a string), `status?` (a string), `policy_uuid?` (a string), `employee?` (an object with `uuid?` (a string)), `days?` (any JSON value).

### `api.timeOffPolicies.list(…)`

`GET /v1/companies/{company_uuid}/time_off_policies` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-companies-company_uuid-time_off_policies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_uuid` | path | a string | yes | The company's UUID. |

Returns a list, each an object with `uuid` (a string), `company_uuid` (a string), `name` (a string), `policy_type` (a string), `is_active` (a boolean).
