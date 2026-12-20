# Deputy

Generated from [`src/catalogue/deputy.ts`](../../src/catalogue/deputy.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.deputy.com/docs/using-oauth-20>
- Import: `import { deputy } from '0-integrations/catalogue/deputy'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{endpoint}/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.deputy` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://once.deputy.com/my/oauth/login`; the code is exchanged at `https://once.deputy.com/my/oauth/access_token`; the access token is sent as a Bearer token in `authorization`.

- `{endpoint}`: kept at sign-in from the token answer's `endpoint`.

Before consenting, the user reads: “It acts in your Deputy install with your user's access, reading and posting data, which can include employees' dates of birth, genders, home addresses, pay rates and labor costs.”

- Redirect URI: `<baseUrl>/callback/deputy`.
- Scopes: `longlife_refresh_token` (all required).
- Refresh: `https://{endpoint}/oauth/access_token`.
- Revoke: none declared.

### Key

Use `signInWith(deputy, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

This sign-in calls `https://{host}/api/v1`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Install address | the user | Your Deputy install's address, such as acme.au.deputy.com: the name and the region in the address you sign in at. |
| `accessToken` | Permanent token | the user, secret | For your own Deputy install: an admin adds an OAuth client in the admin area of the install, at https://{install}.{geo}.deputy.com/exec/devapp/oauth\_clients, then Get an Access Token on its page (shown once). It reads as the user who made it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.employees.list(…)`

`POST /resource/Employee/QUERY` · [docs](<https://developer.deputy.com/reference/searchemployee-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | `integer` | no | 100 by default, at most 500. |

Yields `{ Id: integer; FirstName?: string; LastName?: string; DisplayName?: string; Active?: boolean; Company?: integer; UserId?: integer; Modified?: string }`.

Paged (`offset`), read with `for await`.

### `api.timesheets.list(…)`

`POST /resource/Timesheet/QUERY` · [docs](<https://developer.deputy.com/reference/searchtimesheet-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | `integer` | no | 100 by default, at most 500. |

Yields `{ Id: integer; Employee?: integer; Date?: string; StartTime?: integer; EndTime?: integer; TotalTime?: number; OperationalUnit?: integer; TimeApproved?: boolean }`.

Paged (`offset`), read with `for await`.

### `api.timesheets.get(…)`

`GET /resource/Timesheet/{id}` · [docs](<https://developer.deputy.com/reference/gettimesheetbyid-1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ Id: integer; Employee?: integer; Date?: string; StartTime?: integer; EndTime?: integer; TotalTime?: number; OperationalUnit?: integer; TimeApproved?: boolean }`.

### `api.rosters.list(…)`

`POST /resource/Roster/QUERY` · [docs](<https://developer.deputy.com/reference/searchroster-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | `integer` | no | 100 by default, at most 500. |

Yields `{ Id: integer; Employee?: integer; Date?: string; StartTime?: integer; EndTime?: integer; OperationalUnit?: integer; Published?: boolean; Open?: boolean }`.

Paged (`offset`), read with `for await`.

### `api.leaveRequests.list(…)`

`POST /resource/Leave/QUERY` · [docs](<https://developer.deputy.com/reference/searchleave-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | `integer` | no | 100 by default, at most 500. |

Yields `{ Id: integer; Employee?: integer; Company?: integer; LeaveRule?: integer; Start?: integer; End?: integer; Status?: integer; Modified?: string }`.

Paged (`offset`), read with `for await`.

### `api.leaveRequests.get(…)`

`GET /resource/Leave/{id}` · [docs](<https://developer.deputy.com/reference/getleavebyid-1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ Id: integer; Employee?: integer; Company?: integer; LeaveRule?: integer; Start?: integer; End?: integer; Status?: integer; Modified?: string }`.

### `api.leaveRequests.create(…)`

`POST /resource/Leave` · [docs](<https://developer.deputy.com/docs/adding-a-leave-request-for-an-employee>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Employee` | body | `integer` | yes | The employee requesting leave. |
| `LeaveRule` | body | `integer` | yes | The leave rule (type), from leaveRules.list. |
| `Company` | body | `integer` | yes | The location the leave is applied against for unavailability and timesheets, from locations.list. |
| `DateStart` | body | `string` | yes | YYYY-MM-DD. |
| `Start` | body | `integer` | yes | The start time, a Unix timestamp. |
| `DateEnd` | body | `string` | yes | YYYY-MM-DD. |
| `End` | body | `integer` | yes | The end time, a Unix timestamp. |
| `Comment` | body | `string` | yes | The employee's comment to the manager. |

Returns `{ Id: integer; Employee?: integer; Company?: integer; LeaveRule?: integer; Start?: integer; End?: integer; Status?: integer; Modified?: string }`.

### `api.leaveRules.list(…)`

`GET /resource/LeaveRules` · [docs](<https://developer.deputy.com/reference/listleaverules-1>)

Returns `{ Id: integer; Name?: string; Visible?: boolean; Modified?: string }[]`.

### `api.locations.list(…)`

`GET /resource/Company` · [docs](<https://developer.deputy.com/reference/listcompany-1>)

Returns `{ Id: integer; Code?: string; CompanyName?: string; Active?: boolean; Modified?: string }[]`.
