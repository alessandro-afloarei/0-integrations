# Homebase

Generated from [`src/catalogue/homebase.ts`](../../src/catalogue/homebase.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.joinhomebase.com/reference/authentication-1>
- Id: `homebase`, imported from `0-integrations/catalogue/homebase`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.joinhomebase.com/api/public`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Needs Homebase's All in One plan. In the owner's account, request it under Settings, Account, API Access (Request API Key); it shows there once Homebase approves the request, usually within a business day. It reads every location of the company. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.locations.list(…)`

`GET /locations` · [docs](<https://docs.joinhomebase.com/reference/getlocations>)

Yields each record: an object with `uuid` (a string), `name?` (a string), `time_zone?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.employees.list(…)`

`GET /locations/{location_uuid}/employees` · [docs](<https://docs.joinhomebase.com/reference/getlocationslocationuuidemployees>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_uuid` | path | a string | yes |  |
| `per_page` | query | an integer | no | Results per page. |
| `with_archived` | query | a boolean | no | true includes archived employees; false by default. |

Yields each record: an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `job?` (an object with `id?` (an integer), `level?` (a string), `default_role?` (a string), `archived_at?` (a string)), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.shifts.list(…)`

`GET /locations/{location_uuid}/shifts` · [docs](<https://docs.joinhomebase.com/reference/getlocationslocationuuidshifts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_uuid` | path | a string | yes |  |
| `start_date` | query | a string | yes | ISO 8601. |
| `end_date` | query | a string | yes | ISO 8601. |
| `open` | query | a boolean | no | true lists open shifts only. |
| `date_filter` | query | a string, one of `start_at`, `end_at`, `created_at`, `updated_at` | no | The date the range applies to; start\_at by default. |
| `per_page` | query | an integer | no | Results per page; 25 by default. |

Yields each record: an object with `id` (an integer), `user_id?` (an integer), `job_id?` (an integer), `role?` (a string), `open?` (a boolean), `published?` (a boolean), `start_at?` (a string), `end_at?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.timecards.list(…)`

`GET /locations/{location_uuid}/timecards` · [docs](<https://docs.joinhomebase.com/reference/getlocationslocationuuidtimecards>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_uuid` | path | a string | yes |  |
| `start_date` | query | a string | yes | ISO 8601. |
| `end_date` | query | a string | yes | ISO 8601. |
| `per_page` | query | an integer | no | Results per page. |
| `date_filter` | query | a string, one of `clock_in`, `clock_out`, `created_at`, `updated_at` | no | The date the range applies to; clock\_in by default. |

Yields each record: an object with `id` (an integer), `user_id?` (an integer), `job_id?` (an integer), `shift_id?` (an integer), `role?` (a string), `approved?` (a boolean), `clock_in?` (a string), `clock_out?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.timecards.get(…)`

`GET /locations/{location_uuid}/timecards/{id}` · [docs](<https://docs.joinhomebase.com/reference/getlocationslocationuuidtimecardsid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_uuid` | path | a string | yes |  |
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `user_id?` (an integer), `job_id?` (an integer), `shift_id?` (an integer), `role?` (a string), `approved?` (a boolean), `clock_in?` (a string), `clock_out?` (a string).
