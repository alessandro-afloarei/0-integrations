# 7shifts

Generated from [`src/catalogue/sevenshifts.ts`](../../src/catalogue/sevenshifts.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `sevenshifts`, imported from `0-integrations/catalogue/sevenshifts`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.7shifts.com/reference/authentication
- Base URL: `https://api.7shifts.com/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For one company's own use (a product that other 7shifts customers connect needs an OAuth client, which 7shifts issues only to vetted partners): an access token from Company Settings, Developer Tools, Access Tokens, made by a company admin. It has admin-level access to that company; 7shifts deletes a token unused for 6 months. Its shifts and time off need 7shifts' The Works plan (users and time punches alone need Entrée). |

```ts
import { sevenshifts } from '0-integrations/catalogue/sevenshifts';

// In integrations({ ... }):
entries: [sevenshifts],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/sevenshifts.
const api = await app.open(sevenshifts, connectionId, owner);
const answer = await api?.companies.list();
```

## Operations

A key ending in `?` may be missing or null.

### `companies.list`

`GET /companies` · [docs](https://developers.7shifts.com/reference/listcompanies)

Returns an object with `data` (a list, each an object with `id` (a number), `name?` (a string), `status?` (a string), `created?` (a string), `modified?` (a string)).

### `users.list`

`GET /company/{company_id}/users` · [docs](https://developers.7shifts.com/reference/listuserslist)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | an integer | yes |  |
| `location_id` | query | an integer | no | Not with department_id or role_id. |
| `department_id` | query | an integer | no | Not with location_id or role_id. |
| `role_id` | query | an integer | no | Not with location_id or department_id. |
| `status` | query | a string, one of `active`, `inactive` | no |  |
| `name` | query | a string | no | A partial or full name. |
| `modified_since` | query | a string | no | YYYY-MM-DD. |
| `limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `data` (a list, each an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `active?` (a boolean), `employee_id?` (a string), `created?` (a string), `modified?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `timePunches.list`

`GET /company/{company_id}/time_punches` · [docs](https://developers.7shifts.com/reference/gettimepunches)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | an integer | yes |  |
| `location_id` | query | an integer | no |  |
| `user_id` | query | an integer | no |  |
| `approved` | query | a boolean | no | true lists approved punches only, false unapproved; both by default. |
| `modified_since` | query | a string | no | Only records modified after this date time. |
| `clocked_in[gte]` | query | a string | no | Clocked in on or after; ISO 8601, UTC. |
| `clocked_in[lte]` | query | a string | no | Clocked in on or before; ISO 8601, UTC. |
| `limit` | query | an integer | no | 20 by default. |

Returns an object with `data` (a list, each an object with `id` (an integer), `user_id?` (an integer), `shift_id?` (an integer), `location_id?` (an integer), `role_id?` (an integer), `approved?` (a boolean), `clocked_in?` (a string), `clocked_out?` (a string)).

Paged (`cursor`): a walk reads the records at `data`. It [reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) through `modified_since`.

### `timePunches.get`

`GET /company/{company_id}/time_punches/{time_punch_id}` · [docs](https://developers.7shifts.com/reference/gettimepunchbyid)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | an integer | yes |  |
| `time_punch_id` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `user_id?` (an integer), `shift_id?` (an integer), `location_id?` (an integer), `role_id?` (an integer), `approved?` (a boolean), `clocked_in?` (a string), `clocked_out?` (a string)).

### `shifts.list`

`GET /company/{company_id}/shifts` · [docs](https://developers.7shifts.com/reference/listshift)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | an integer | yes |  |
| `location_id` | query | an integer | no |  |
| `user_id` | query | an integer | no |  |
| `start[gte]` | query | a string | no | Starting on or after; ISO 8601. |
| `start[lte]` | query | a string | no | Starting on or before; ISO 8601. |
| `modified_since` | query | a string | no | Only records modified after this date time. |
| `limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `data` (a list, each an object with `id` (an integer), `user_id?` (an integer), `location_id?` (an integer), `department_id?` (an integer), `role_id?` (an integer), `start?` (a string), `end?` (a string), `publish_status?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `timeOff.list`

`GET /time_off` · [docs](https://developers.7shifts.com/reference/gettimeofflist)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | an integer | yes |  |
| `location_id` | query | an integer | no |  |
| `user_id` | query | an integer | no |  |
| `to_date_gte` | query | a string | no | Time off ending after this date; YYYY-MM-DD. |
| `sort_by` | query | a string, one of `created`, `from_date` | no |  |
| `sort_dir` | query | a string, one of `asc`, `desc` | no |  |
| `limit` | query | an integer | no |  |

Returns an object with `data` (a list, each an object with `id` (an integer), `user_id?` (an integer), `company_id?` (an integer), `from_date?` (a string), `to_date?` (a string), `partial?` (a boolean), `amount_of_hours?` (a number), `created?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `timeOff.get`

`GET /time_off/{time_off_id}` · [docs](https://developers.7shifts.com/reference/findbyid)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `time_off_id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `user_id?` (an integer), `company_id?` (an integer), `from_date?` (a string), `to_date?` (a string), `partial?` (a boolean), `amount_of_hours?` (a number), `created?` (a string).
