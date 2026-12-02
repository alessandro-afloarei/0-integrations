# Deputy

Generated from [`src/catalogue/deputy.ts`](../../src/catalogue/deputy.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `deputy`, imported from `0-integrations/catalogue/deputy`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.deputy.com/docs/using-oauth-20
- Base URL: `https://{endpoint}/api/v1`

## Sign-in

### OAuth 2

The person consents at `https://once.deputy.com/my/oauth/login`; the code is exchanged at `https://once.deputy.com/my/oauth/access_token`.

Before consenting, the person reads: “It acts in your Deputy install with your user's access, reading and posting data, which can include employees' dates of birth, genders, home addresses, pay rates and labor costs.”

- Scopes asked: `longlife_refresh_token`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://{endpoint}/oauth/access_token`.
- Revoke: none declared.

```ts
import { deputy } from '0-integrations/catalogue/deputy';

// In integrations({ ... }):
entries: [deputy],
oauth: { deputy: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/deputy; the person starts with a form posted to https://app.example.com/api/integrations/connect/deputy.
const api = await app.open(deputy, connectionId, owner);
const answer = await api?.employees.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Install address | the person |  |  | Your Deputy install's address, such as acme.au.deputy.com: the name and the region in the address you sign in at. |
| `accessToken` | Permanent token | the person, secret |  |  | For your own Deputy install: an admin adds an OAuth client in the admin area of the install, at https://{install}.{geo}.deputy.com/exec/devapp/oauth_clients, then Get an Access Token on its page (shown once). It reads as the user who made it. |

```ts
import { deputy } from '0-integrations/catalogue/deputy';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(deputy, 'key')],

// The person's form posts { secret: { accessToken }, values: { host } } to https://app.example.com/api/integrations/connect/deputy.
const api = await app.open(deputy, connectionId, owner);
const answer = await api?.employees.list();
```

## Operations

A key ending in `?` may be missing or null.

### `employees.list`

`POST /resource/Employee/QUERY` · [docs](https://developer.deputy.com/reference/searchemployee-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | an integer | no | 100 by default, at most 500. |

Returns a list, each an object with `Id` (an integer), `FirstName?` (a string), `LastName?` (a string), `DisplayName?` (a string), `Active?` (a boolean), `Company?` (an integer), `UserId?` (an integer), `Modified?` (a string).

Paged (`offset`): a walk reads each answer.

### `timesheets.list`

`POST /resource/Timesheet/QUERY` · [docs](https://developer.deputy.com/reference/searchtimesheet-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | an integer | no | 100 by default, at most 500. |

Returns a list, each an object with `Id` (an integer), `Employee?` (an integer), `Date?` (a string), `StartTime?` (an integer), `EndTime?` (an integer), `TotalTime?` (a number), `OperationalUnit?` (an integer), `TimeApproved?` (a boolean).

Paged (`offset`): a walk reads each answer.

### `timesheets.get`

`GET /resource/Timesheet/{id}` · [docs](https://developer.deputy.com/reference/gettimesheetbyid-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `Id` (an integer), `Employee?` (an integer), `Date?` (a string), `StartTime?` (an integer), `EndTime?` (an integer), `TotalTime?` (a number), `OperationalUnit?` (an integer), `TimeApproved?` (a boolean).

### `rosters.list`

`POST /resource/Roster/QUERY` · [docs](https://developer.deputy.com/reference/searchroster-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | an integer | no | 100 by default, at most 500. |

Returns a list, each an object with `Id` (an integer), `Employee?` (an integer), `Date?` (a string), `StartTime?` (an integer), `EndTime?` (an integer), `OperationalUnit?` (an integer), `Published?` (a boolean), `Open?` (a boolean).

Paged (`offset`): a walk reads each answer.

### `leaveRequests.list`

`POST /resource/Leave/QUERY` · [docs](https://developer.deputy.com/reference/searchleave-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | body | an integer | no | 100 by default, at most 500. |

Returns a list, each an object with `Id` (an integer), `Employee?` (an integer), `Company?` (an integer), `LeaveRule?` (an integer), `Start?` (an integer), `End?` (an integer), `Status?` (an integer), `Modified?` (a string).

Paged (`offset`): a walk reads each answer.

### `leaveRequests.get`

`GET /resource/Leave/{id}` · [docs](https://developer.deputy.com/reference/getleavebyid-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `Id` (an integer), `Employee?` (an integer), `Company?` (an integer), `LeaveRule?` (an integer), `Start?` (an integer), `End?` (an integer), `Status?` (an integer), `Modified?` (a string).

### `leaveRequests.create`

`POST /resource/Leave` · [docs](https://developer.deputy.com/docs/adding-a-leave-request-for-an-employee)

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

### `leaveRules.list`

`GET /resource/LeaveRules` · [docs](https://developer.deputy.com/reference/listleaverules-1)

Returns a list, each an object with `Id` (an integer), `Name?` (a string), `Visible?` (a boolean), `Modified?` (a string).

### `locations.list`

`GET /resource/Company` · [docs](https://developer.deputy.com/reference/listcompany-1)

Returns a list, each an object with `Id` (an integer), `Code?` (a string), `CompanyName?` (a string), `Active?` (a boolean), `Modified?` (a string).
