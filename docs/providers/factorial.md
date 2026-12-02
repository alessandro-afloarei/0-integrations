# Factorial

Generated from [`src/catalogue/factorial.ts`](../../src/catalogue/factorial.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://apidoc.factorialhr.com/docs/authentication>
- Id: `factorial`, imported from `0-integrations/catalogue/factorial`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.factorialhr.com/api/2026-10-01/resources`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.factorial` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://id.factorialhr.com/oauth/authorize`; the code is exchanged at `https://id.factorialhr.com/api/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “A Factorial admin must be signed in to authorize it. It gets a company token, like an API key, limited to employees, locations and time off: across the whole company it can read and change them, employees' social security numbers, national ids, bank details, birthdays, home addresses and certified disability levels included.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/factorial`.
- Scopes asked: `employees`, `company_locations`, `time_off`.
- Refresh: a grant with a refresh token is refreshed at `https://id.factorialhr.com/api/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://id.factorialhr.com/api/oauth/revoke`, with the refresh token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(factorial, 'key')` in `entries`.

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own company: a key a Factorial admin creates under Settings, then API Keys. It reaches every scope and does not expire. An app other companies connect uses the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.employees.list(…)`

`GET /employees/employees` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-employees-employees>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `full_text_name` | query | a string | no | A name to match. |
| `only_active` | query | a boolean | no | true keeps the employees not terminated as of today; false has no effect. The schema marks it required. |
| `only_managers` | query | a boolean | no | true keeps the employees with a direct report; false has no effect. The schema marks it required. |
| `limit` | query | an integer | no | 100 by default and at most. |

Yields each record: an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `location_id?` (a string), `manager_id?` (a string), `active?` (a boolean), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.employees.get(…)`

`GET /employees/employees/{id}` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-employees-employees-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `location_id?` (a string), `manager_id?` (a string), `active?` (a boolean), `updated_at?` (a string), or `null` when it is not found.

### `api.teams.list(…)`

`GET /teams/teams` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-teams-teams>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default and at most. |

Yields each record: an object with `id` (a string), `name?` (a string), `description?` (a string), `parent_team_id?` (a string), `depth?` (an integer).

Paged (`cursor`), read with `for await`.

### `api.locations.list(…)`

`GET /locations/locations` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-locations-locations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default and at most. |

Yields each record: an object with `id` (a string), `name?` (a string), `main?` (a boolean), `timezone?` (a string), `city?` (a string), `country?` (a string).

Paged (`cursor`), read with `for await`.

### `api.leaves.list(…)`

`GET /timeoff/leaves` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-timeoff-leaves>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employee_ids[]` | query | a string | no | One employee's id. |
| `from` | query | a string | no | Leaves ending on or after this date (YYYY-MM-DD). |
| `to` | query | a string | no | Leaves starting on or before this date (YYYY-MM-DD). |
| `include_pending` | query | a boolean | no | Alone, only the leaves awaiting a decision. |
| `include_deleted_leaves` | query | a boolean | no | Deleted leaves are left out when not given. The schema marks it required. |
| `limit` | query | an integer | no | 100 by default and at most. |

Yields each record: an object with `id` (a string), `employee_id?` (a string), `start_on?` (a string), `finish_on?` (a string), `leave_type_id?` (a string), `approved?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.leaves.get(…)`

`GET /timeoff/leaves/{id}` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-timeoff-leaves-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `employee_id?` (a string), `start_on?` (a string), `finish_on?` (a string), `leave_type_id?` (a string), `approved?` (a boolean), `created_at?` (a string), `updated_at?` (a string), or `null` when it is not found.

### `api.leaveTypes.list(…)`

`GET /timeoff/leave_types` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-timeoff-leave-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default and at most. |

Yields each record: an object with `id` (a string), `name?` (a string), `identifier?` (a string), `active?` (a boolean), `approval_required?` (a boolean).

Paged (`cursor`), read with `for await`.

## Webhook

The `x-factorial-wh-challenge` header is the secret itself.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/factorial`.
