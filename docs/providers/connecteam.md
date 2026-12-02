# Connecteam

Generated from [`src/catalogue/connecteam.ts`](../../src/catalogue/connecteam.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `connecteam`, imported from `0-integrations/catalogue/connecteam`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.connecteam.com/docs/authentication-1
- Base URL: `https://{apiHost}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.connecteam.com` | `api.connecteam.com`, `api-au.connecteam.com` | api-au.connecteam.com if you sign in to Connecteam at app-au.connecteam.com, else api.connecteam.com. |
| `apiKey` | API key | the person, secret |  |  | Connecteam's terms keep the API to "Customer’s internal business purposes". An owner makes it: General Settings, API keys (a setting accessible to owners only), Add API key. The API needs the Expert plan or higher; time clocks and schedules need the Operations hub, time off the HR & Skills hub. |

```ts
import { connecteam } from '0-integrations/catalogue/connecteam';

// In integrations({ ... }):
entries: [connecteam],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/connecteam.
const api = await app.open(connecteam, connectionId, owner);
const answer = await api?.users.list();
```

### Token

What the person enters is posted to `https://{apiHost}/oauth/v1/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.connecteam.com` | `api.connecteam.com`, `api-au.connecteam.com` | api-au.connecteam.com if you sign in to Connecteam at app-au.connecteam.com, else api.connecteam.com. |
| `clientId` | Client ID | the person |  |  | Connecteam's terms keep the API to "Customer’s internal business purposes". Of an OAuth 2.0 app from your name, Integration Center, OAuth 2.0, made with account_information.read, users.read, time_clock.read, time_off.read and schedule.read. The API needs the Expert plan or higher. |
| `clientSecret` | Client secret | the person, secret |  |  | The same app's client secret (shown once). |

```ts
import { connecteam } from '0-integrations/catalogue/connecteam';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(connecteam, 'token')],

// The person's form posts { secret: { clientSecret }, values: { apiHost, clientId } } to https://app.example.com/api/integrations/connect/connecteam.
const api = await app.open(connecteam, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`GET /users/v1/users` · [docs](https://developer.connecteam.com/reference/get_users_users_v1_users_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 10 by default, at most 500. |
| `userStatus` | query | a string, one of `active`, `archived`, `all` | no | active by default. |

Returns an object with `data` (an object with `users` (a list, each an object with `userId` (an integer), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `userType?` (a string), `isArchived?` (a boolean), `createdAt?` (an integer), `modifiedAt?` (an integer))).

Paged (`offset`): a walk reads the records at `data.users`.

### `timeClocks.list`

`GET /time-clock/v1/time-clocks` · [docs](https://developer.connecteam.com/reference/get_time_clocks_time_clock_v1_time_clocks_get)

Returns an object with `data` (an object with `timeClocks` (a list, each an object with `id` (an integer), `name?` (a string), `isArchived?` (a boolean))).

### `timeActivities.list`

`GET /time-clock/v1/time-clocks/{timeClockId}/time-activities` · [docs](https://developer.connecteam.com/reference/get_time_activities_time_clock_v1_time_clocks__timeclockid__time_activities_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `timeClockId` | path | an integer | yes |  |
| `startDate` | query | a string | yes | YYYY-MM-DD; at most 92 days before endDate. |
| `endDate` | query | a string | yes | YYYY-MM-DD. |

Returns an object with `data` (an object with `timeActivitiesByUsers` (a list, each an object with `userId` (an integer), `shifts?` (a list, each an object with `id` (a string), `start?` (an object with `timestamp?` (an integer), `timezone?` (a string)), `end?` (an object with `timestamp?` (an integer), `timezone?` (a string)), `jobId?` (a string), `schedulerShiftId?` (a string), `createdAt?` (an integer), `modifiedAt?` (an integer)))).

### `timeOffRequests.list`

`GET /time-off/v1/requests` · [docs](https://developer.connecteam.com/reference/list_time_off_requests_time_off_v1_requests_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `startDate` | query | a string | yes | YYYY-MM-DD; requests overlapping the range. |
| `endDate` | query | a string | yes | YYYY-MM-DD; at most 365 days after startDate. |
| `userIds` | query | an integer | no | One user id; every user by default. |
| `statuses` | query | a string, one of `approved`, `pending`, `denied` | no | approved by default. |
| `limit` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `data` (an object with `requests` (a list, each an object with `id` (a string), `userId?` (an integer), `policyTypeId?` (a string), `isAllDay?` (a boolean), `startDate?` (a string), `endDate?` (a string), `status?` (a string), `createdAt?` (an integer))).

Paged (`offset`): a walk reads the records at `data.requests`.

### `policyTypes.list`

`GET /time-off/v1/policy-types` · [docs](https://developer.connecteam.com/reference/get_policy_groups_time_off_v1_policy_types_get)

Returns an object with `data` (an object with `policyTypes` (a list, each an object with `id` (a string), `name?` (a string))).

### `schedulers.list`

`GET /scheduler/v1/schedulers` · [docs](https://developer.connecteam.com/reference/get_schedulers_scheduler_v1_schedulers_get)

Returns an object with `data` (an object with `schedulers` (a list, each an object with `schedulerId` (an integer), `name?` (a string), `isArchived?` (a boolean), `timezone?` (a string))).

### `shifts.list`

`GET /scheduler/v1/schedulers/{schedulerId}/shifts` · [docs](https://developer.connecteam.com/reference/get_shifts_scheduler_v1_schedulers__schedulerid__shifts_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `schedulerId` | path | an integer | yes |  |
| `startTime` | query | an integer | yes | Unix seconds; at most 92 days before endTime. |
| `endTime` | query | an integer | yes | Unix seconds. |
| `isOpenShift` | query | a boolean | no |  |
| `isPublished` | query | a boolean | no |  |
| `title` | query | a string | no |  |
| `limit` | query | an integer | no | 10 by default, at most 500. |

Returns an object with `data` (an object with `shifts` (a list, each an object with `id` (a string), `title?` (a string), `startTime?` (an integer), `endTime?` (an integer), `timezone?` (a string), `assignedUserIds?` (a list, each an integer), `isOpenShift?` (a boolean), `isPublished?` (a boolean))).

Paged (`offset`): a walk reads the records at `data.shifts`.

## Webhook

The `x-webhook-secret` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/connecteam` once `webhooks: { secrets: { connecteam: secret } }` holds the secret.
