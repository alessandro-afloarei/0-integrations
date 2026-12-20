# Homebase

Generated from [`src/catalogue/homebase.ts`](../../src/catalogue/homebase.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.joinhomebase.com/reference/authentication-1>
- Import: `import { homebase } from '0-integrations/catalogue/homebase'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.joinhomebase.com/api/public`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Needs Homebase's All in One plan. In the owner's account, request it under Settings, Account, API Access (Request API Key); it shows there once Homebase approves the request, usually within a business day. It reads every location of the company. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.locations.list(…)`

`GET /locations` · [docs](<https://docs.joinhomebase.com/reference/getlocations>)

Yields `{ uuid: string; name?: string; time_zone?: string; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.employees.list(…)`

`GET /locations/{location_uuid}/employees` · [docs](<https://docs.joinhomebase.com/reference/getlocationslocationuuidemployees>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_uuid` | path | `string` | yes |  |
| `per_page` | query | `integer` | no | Results per page. |
| `with_archived` | query | `boolean` | no | true includes archived employees; false by default. |

Yields `{ id: integer; first_name?: string; last_name?: string; email?: string; job?: { id?: integer; level?: string; default_role?: string; archived_at?: string }; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.shifts.list(…)`

`GET /locations/{location_uuid}/shifts` · [docs](<https://docs.joinhomebase.com/reference/getlocationslocationuuidshifts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_uuid` | path | `string` | yes |  |
| `start_date` | query | `string` | yes | ISO 8601. |
| `end_date` | query | `string` | yes | ISO 8601. |
| `open` | query | `boolean` | no | true lists open shifts only. |
| `date_filter` | query | `string` (`start_at`, `end_at`, `created_at`, `updated_at`) | no | The date the range applies to; start\_at by default. |
| `per_page` | query | `integer` | no | Results per page; 25 by default. |

Yields `{ id: integer; user_id?: integer; job_id?: integer; role?: string; open?: boolean; published?: boolean; start_at?: string; end_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.timecards.list(…)`

`GET /locations/{location_uuid}/timecards` · [docs](<https://docs.joinhomebase.com/reference/getlocationslocationuuidtimecards>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `location_uuid` | path | `string` | yes |  |
| `start_date` | query | `string` | yes | ISO 8601. |
| `end_date` | query | `string` | yes | ISO 8601. |
| `per_page` | query | `integer` | no | Results per page. |
| `date_filter` | query | `string` (`clock_in`, `clock_out`, `created_at`, `updated_at`) | no | The date the range applies to; clock\_in by default. |

Yields `{ id: integer; user_id?: integer; job_id?: integer; shift_id?: integer; role?: string; approved?: boolean; clock_in?: string; clock_out?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.timecards.get(…)`

`GET /locations/{location_uuid}/timecards/{id}` · [docs](<https://docs.joinhomebase.com/reference/getlocationslocationuuidtimecardsid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `location_uuid` | path | `string` | yes |
| `id` | path | `integer` | yes |

Returns `{ id: integer; user_id?: integer; job_id?: integer; shift_id?: integer; role?: string; approved?: boolean; clock_in?: string; clock_out?: string }`.
