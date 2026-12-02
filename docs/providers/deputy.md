# Deputy

Generated from [`src/catalogue/deputy.ts`](../../src/catalogue/deputy.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.deputy.com/docs/using-oauth-20>
- Id: `deputy`, imported from `0-integrations/catalogue/deputy`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{endpoint}/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.deputy` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://once.deputy.com/my/oauth/login`; the code is exchanged at `https://once.deputy.com/my/oauth/access_token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{endpoint}`: kept at sign-in from the token answer's `endpoint`.

Before consenting, the person reads: “It acts in your Deputy install with your user's access, reading and posting data, which can include employees' dates of birth, genders, home addresses, pay rates and labor costs.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/deputy`.
- Scopes asked: `longlife_refresh_token`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://{endpoint}/oauth/access_token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(deputy, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

This sign-in calls `https://{host}/api/v1`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Install address | the person |  |  | Your Deputy install's address, such as acme.au.deputy.com: the name and the region in the address you sign in at. |
| `accessToken` | Permanent token | the person, secret |  |  | For your own Deputy install: an admin adds an OAuth client in the admin area of the install, at https://{install}.{geo}.deputy.com/exec/devapp/oauth\_clients, then Get an Access Token on its page (shown once). It reads as the user who made it. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.employees.list(…)`

`POST /resource/Employee/QUERY` · [docs](<https://developer.deputy.com/reference/searchemployee-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `Id` (an integer), `FirstName?` (a string), `LastName?` (a string), `DisplayName?` (a string), `Active?` (a boolean), `Company?` (an integer), `UserId?` (an integer), `Modified?` (a string).

Paged (`offset`), read with `for await`.

### `api.timesheets.list(…)`

`POST /resource/Timesheet/QUERY` · [docs](<https://developer.deputy.com/reference/searchtimesheet-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `Id` (an integer), `Employee?` (an integer), `Date?` (a string), `StartTime?` (an integer), `EndTime?` (an integer), `TotalTime?` (a number), `OperationalUnit?` (an integer), `TimeApproved?` (a boolean).

Paged (`offset`), read with `for await`.

### `api.timesheets.get(…)`

`GET /resource/Timesheet/{id}` · [docs](<https://developer.deputy.com/reference/gettimesheetbyid-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `Id` (an integer), `Employee?` (an integer), `Date?` (a string), `StartTime?` (an integer), `EndTime?` (an integer), `TotalTime?` (a number), `OperationalUnit?` (an integer), `TimeApproved?` (a boolean).

### `api.rosters.list(…)`

`POST /resource/Roster/QUERY` · [docs](<https://developer.deputy.com/reference/searchroster-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `Id` (an integer), `Employee?` (an integer), `Date?` (a string), `StartTime?` (an integer), `EndTime?` (an integer), `OperationalUnit?` (an integer), `Published?` (a boolean), `Open?` (a boolean).

Paged (`offset`), read with `for await`.

### `api.leaveRequests.list(…)`

`POST /resource/Leave/QUERY` · [docs](<https://developer.deputy.com/reference/searchleave-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `Id` (an integer), `Employee?` (an integer), `Company?` (an integer), `LeaveRule?` (an integer), `Start?` (an integer), `End?` (an integer), `Status?` (an integer), `Modified?` (a string).

Paged (`offset`), read with `for await`.

### `api.leaveRequests.get(…)`

`GET /resource/Leave/{id}` · [docs](<https://developer.deputy.com/reference/getleavebyid-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `Id` (an integer), `Employee?` (an integer), `Company?` (an integer), `LeaveRule?` (an integer), `Start?` (an integer), `End?` (an integer), `Status?` (an integer), `Modified?` (a string).

### `api.leaveRequests.create(…)`

`POST /resource/Leave` · [docs](<https://developer.deputy.com/docs/adding-a-leave-request-for-an-employee>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Employee` | body | an integer | yes | The employee requesting leave. |
| `LeaveRule` | body | an integer | yes | The leave rule (type), from leaveRules.list. |
| `Company` | body | an integer | yes | The location the leave is applied against for unavailability and timesheets, from locations.list. |
| `DateStart` | body | a string | yes | YYYY-MM-DD. |
| `Start` | body | an integer | yes | The start time, a Unix timestamp. |
| `DateEnd` | body | a string | yes | YYYY-MM-DD. |
| `End` | body | an integer | yes | The end time, a Unix timestamp. |
| `Comment` | body | a string | yes | The employee's comment to the manager. |

Returns an object with `Id` (an integer), `Employee?` (an integer), `Company?` (an integer), `LeaveRule?` (an integer), `Start?` (an integer), `End?` (an integer), `Status?` (an integer), `Modified?` (a string).

### `api.leaveRules.list(…)`

`GET /resource/LeaveRules` · [docs](<https://developer.deputy.com/reference/listleaverules-1>)

Returns a list, each an object with `Id` (an integer), `Name?` (a string), `Visible?` (a boolean), `Modified?` (a string).

### `api.locations.list(…)`

`GET /resource/Company` · [docs](<https://developer.deputy.com/reference/listcompany-1>)

Returns a list, each an object with `Id` (an integer), `Code?` (a string), `CompanyName?` (a string), `Active?` (a boolean), `Modified?` (a string).
