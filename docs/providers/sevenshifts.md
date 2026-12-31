# 7shifts

Generated from [`src/catalogue/sevenshifts.ts`](../../src/catalogue/sevenshifts.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.7shifts.com/reference/authentication>
- Import: `import { sevenshifts } from '0-integrations/catalogue/sevenshifts'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.7shifts.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access token | the user, secret | For one company's own use (a product that other 7shifts customers connect needs an OAuth client, which 7shifts issues only to vetted partners): an access token from Company Settings, Developer Tools, Access Tokens, made by a company admin. It has admin-level access to that company; 7shifts deletes a token unused for 6 months. Its shifts and time off need 7shifts' The Works plan (users and time punches alone need Entrée). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.companies.list(…)`

`GET /companies` · [docs](<https://developers.7shifts.com/reference/listcompanies>)

Returns `{ data: { id: number; name?: string; status?: string; created?: string; modified?: string }[] }`.

### `api.users.list(…)`

`GET /company/{company_id}/users` · [docs](<https://developers.7shifts.com/reference/listuserslist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | `integer` | yes |  |
| `location_id` | query | `integer` | no | Not with department\_id or role\_id. |
| `department_id` | query | `integer` | no | Not with location\_id or role\_id. |
| `role_id` | query | `integer` | no | Not with location\_id or department\_id. |
| `status` | query | `string` (`active`, `inactive`) | no |  |
| `name` | query | `string` | no | A partial or full name. |
| `modified_since` | query | `string` | no | YYYY-MM-DD: only users modified since this day. |
| `limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; first_name?: string; last_name?: string; email?: string; active?: boolean; employee_id?: string; created?: string; modified?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `modified_since`, sent as a day.

### `api.timePunches.list(…)`

`GET /company/{company_id}/time_punches` · [docs](<https://developers.7shifts.com/reference/gettimepunches>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | `integer` | yes |  |
| `location_id` | query | `integer` | no |  |
| `user_id` | query | `integer` | no |  |
| `approved` | query | `boolean` | no | true lists approved punches only, false unapproved; both by default. |
| `modified_since` | query | `string` | no | Only records modified after this date time. |
| `clocked_in[gte]` | query | `string` | no | Clocked in on or after; ISO 8601, UTC. |
| `clocked_in[lte]` | query | `string` | no | Clocked in on or before; ISO 8601, UTC. |
| `limit` | query | `integer` | no | 20 by default. |

Yields `{ id: integer; user_id?: integer; shift_id?: integer; location_id?: integer; role_id?: integer; approved?: boolean; clocked_in?: string; clocked_out?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `modified_since`.

### `api.timePunches.get(…)`

`GET /company/{company_id}/time_punches/{time_punch_id}` · [docs](<https://developers.7shifts.com/reference/gettimepunchbyid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `company_id` | path | `integer` | yes |
| `time_punch_id` | path | `integer` | yes |

Returns `{ data: { id: integer; user_id?: integer; shift_id?: integer; location_id?: integer; role_id?: integer; approved?: boolean; clocked_in?: string; clocked_out?: string } }`.

### `api.shifts.list(…)`

`GET /company/{company_id}/shifts` · [docs](<https://developers.7shifts.com/reference/listshift>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | `integer` | yes |  |
| `location_id` | query | `integer` | no |  |
| `user_id` | query | `integer` | no |  |
| `start[gte]` | query | `string` | no | Starting on or after; ISO 8601. |
| `start[lte]` | query | `string` | no | Starting on or before; ISO 8601. |
| `modified_since` | query | `string` | no | Only records modified after this date time. |
| `limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; user_id?: integer; location_id?: integer; department_id?: integer; role_id?: integer; start?: string; end?: string; publish_status?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `modified_since`.

### `api.timeOff.list(…)`

`GET /time_off` · [docs](<https://developers.7shifts.com/reference/gettimeofflist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | `integer` | yes |  |
| `location_id` | query | `integer` | no |  |
| `user_id` | query | `integer` | no |  |
| `to_date_gte` | query | `string` | no | Time off ending after this date; YYYY-MM-DD. |
| `sort_by` | query | `string` (`created`, `from_date`) | no |  |
| `sort_dir` | query | `string` (`asc`, `desc`) | no |  |
| `limit` | query | `integer` | no |  |

Yields `{ id: integer; user_id?: integer; company_id?: integer; from_date?: string; to_date?: string; partial?: boolean; amount_of_hours?: number; created?: string }`.

Paged (`cursor`), read with `for await`.

### `api.timeOff.get(…)`

`GET /time_off/{time_off_id}` · [docs](<https://developers.7shifts.com/reference/findbyid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `time_off_id` | path | `integer` | yes |

Returns `{ id: integer; user_id?: integer; company_id?: integer; from_date?: string; to_date?: string; partial?: boolean; amount_of_hours?: number; created?: string }`.
