# Factorial

Generated from [`src/catalogue/factorial.ts`](../../src/catalogue/factorial.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://apidoc.factorialhr.com/docs/authentication>
- Import: `import { factorial } from '0-integrations/catalogue/factorial'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.factorialhr.com/api/2026-10-01/resources`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.factorial` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://id.factorialhr.com/oauth/authorize`; the code is exchanged at `https://id.factorialhr.com/api/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “A Factorial admin must be signed in to authorize it. It gets a company token, like an API key, limited to employees, locations and time off: across the whole company it can read and change them, employees' social security numbers, national ids, bank details, birthdays, home addresses and certified disability levels included.”

- Redirect URI: `<baseUrl>/callback/factorial`.
- Scopes: `employees`, `company_locations`, `time_off`.
- Refresh: `https://id.factorialhr.com/api/oauth/token`.
- Revoke: client-authenticated `POST https://id.factorialhr.com/api/oauth/revoke` with refresh token, else access token.

### Key

Use `signInWith(factorial, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own company: a key a Factorial admin creates under Settings, then API Keys. It reaches every scope and does not expire. An app other companies connect uses the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.employees.list(…)`

`GET /employees/employees` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-employees-employees>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `full_text_name` | query | `string` | no | A name to match. |
| `only_active` | query | `boolean` | no | true keeps the employees not terminated as of today; false has no effect. The schema marks it required. |
| `only_managers` | query | `boolean` | no | true keeps the employees with a direct report; false has no effect. The schema marks it required. |
| `updated_at_gteq` | query | `string` | no | YYYY-MM-DD: only employees last updated on or after this day. |
| `limit` | query | `integer` | no | 100 by default and at most. |

Yields `{ id: string; first_name?: string; last_name?: string; email?: string; location_id?: string; manager_id?: string; active?: boolean; updated_at?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at_gteq`, sent as a day.

### `api.employees.get(…)`

`GET /employees/employees/{id}` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-employees-employees-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; first_name?: string; last_name?: string; email?: string; location_id?: string; manager_id?: string; active?: boolean; updated_at?: string }` (or `null` on 404).

### `api.teams.list(…)`

`GET /teams/teams` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-teams-teams>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default and at most. |

Yields `{ id: string; name?: string; description?: string; parent_team_id?: string; depth?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.locations.list(…)`

`GET /locations/locations` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-locations-locations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default and at most. |

Yields `{ id: string; name?: string; main?: boolean; timezone?: string; city?: string; country?: string }`.

Paged (`cursor`), read with `for await`.

### `api.leaves.list(…)`

`GET /timeoff/leaves` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-timeoff-leaves>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employee_ids[]` | query | `string` | no | One employee's id. |
| `from` | query | `string` | no | Leaves ending on or after this date (YYYY-MM-DD). |
| `to` | query | `string` | no | Leaves starting on or before this date (YYYY-MM-DD). |
| `include_pending` | query | `boolean` | no | Alone, only the leaves awaiting a decision. |
| `include_deleted_leaves` | query | `boolean` | no | Deleted leaves are left out when not given. The schema marks it required. |
| `limit` | query | `integer` | no | 100 by default and at most. |

Yields `{ id: string; employee_id?: string; start_on?: string; finish_on?: string; leave_type_id?: string; approved?: boolean; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.leaves.get(…)`

`GET /timeoff/leaves/{id}` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-timeoff-leaves-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; employee_id?: string; start_on?: string; finish_on?: string; leave_type_id?: string; approved?: boolean; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.leaveTypes.list(…)`

`GET /timeoff/leave_types` · [docs](<https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources-timeoff-leave-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default and at most. |

Yields `{ id: string; name?: string; identifier?: string; active?: boolean; approval_required?: boolean }`.

Paged (`cursor`), read with `for await`.

## Webhook

Header `x-factorial-wh-challenge` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/factorial`.
