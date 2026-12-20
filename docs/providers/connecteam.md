# Connecteam

Generated from [`src/catalogue/connecteam.ts`](../../src/catalogue/connecteam.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.connecteam.com/docs/authentication-1>
- Import: `import { connecteam } from '0-integrations/catalogue/connecteam'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.connecteam.com` | `api.connecteam.com`, `api-au.connecteam.com` | api-au.connecteam.com if you sign in to Connecteam at app-au.connecteam.com, else api.connecteam.com. |
| `apiKey` | API key | the user, secret |  |  | Connecteam's terms keep the API to "Customer’s internal business purposes". An owner makes it: General Settings, API keys (a setting accessible to owners only), Add API key. The API needs the Expert plan or higher; time clocks and schedules need the Operations hub, time off the HR \& Skills hub. |

### Token

Use `signInWith(connecteam, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://{apiHost}/oauth/v1/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.connecteam.com` | `api.connecteam.com`, `api-au.connecteam.com` | api-au.connecteam.com if you sign in to Connecteam at app-au.connecteam.com, else api.connecteam.com. |
| `clientId` | Client ID | the user |  |  | Connecteam's terms keep the API to "Customer’s internal business purposes". Of an OAuth 2.0 app from your name, Integration Center, OAuth 2.0, made with account\_information.read, users.read, time\_clock.read, time\_off.read and schedule.read. The API needs the Expert plan or higher. |
| `clientSecret` | Client secret | the user, secret |  |  | The same app's client secret (shown once). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /users/v1/users` · [docs](<https://developer.connecteam.com/reference/get_users_users_v1_users_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 10 by default, at most 500. |
| `userStatus` | query | `string` (`active`, `archived`, `all`) | no | active by default. |

Yields `{ userId: integer; firstName?: string; lastName?: string; email?: string; userType?: string; isArchived?: boolean; createdAt?: integer; modifiedAt?: integer }`.

Paged (`offset`), read with `for await`.

### `api.timeClocks.list(…)`

`GET /time-clock/v1/time-clocks` · [docs](<https://developer.connecteam.com/reference/get_time_clocks_time_clock_v1_time_clocks_get>)

Returns `{ data: { timeClocks: { id: integer; name?: string; isArchived?: boolean }[] } }`.

### `api.timeActivities.list(…)`

`GET /time-clock/v1/time-clocks/{timeClockId}/time-activities` · [docs](<https://developer.connecteam.com/reference/get_time_activities_time_clock_v1_time_clocks__timeclockid__time_activities_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `timeClockId` | path | `integer` | yes |  |
| `startDate` | query | `string` | yes | YYYY-MM-DD; at most 92 days before endDate. |
| `endDate` | query | `string` | yes | YYYY-MM-DD. |

Returns `{ data: { timeActivitiesByUsers: { userId: integer; shifts?: { id: string; start?: { timestamp?: integer; timezone?: string }; end?: { timestamp?: integer; timezone?: string }; jobId?: string; schedulerShiftId?: string; createdAt?: integer; modifiedAt?: integer }[] }[] } }`.

### `api.timeOffRequests.list(…)`

`GET /time-off/v1/requests` · [docs](<https://developer.connecteam.com/reference/list_time_off_requests_time_off_v1_requests_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `startDate` | query | `string` | yes | YYYY-MM-DD; requests overlapping the range. |
| `endDate` | query | `string` | yes | YYYY-MM-DD; at most 365 days after startDate. |
| `userIds` | query | `integer` | no | One user id; every user by default. |
| `statuses` | query | `string` (`approved`, `pending`, `denied`) | no | approved by default. |
| `limit` | query | `integer` | no | 10 by default, at most 100. |

Yields `{ id: string; userId?: integer; policyTypeId?: string; isAllDay?: boolean; startDate?: string; endDate?: string; status?: string; createdAt?: integer }`.

Paged (`offset`), read with `for await`.

### `api.policyTypes.list(…)`

`GET /time-off/v1/policy-types` · [docs](<https://developer.connecteam.com/reference/get_policy_groups_time_off_v1_policy_types_get>)

Returns `{ data: { policyTypes: { id: string; name?: string }[] } }`.

### `api.schedulers.list(…)`

`GET /scheduler/v1/schedulers` · [docs](<https://developer.connecteam.com/reference/get_schedulers_scheduler_v1_schedulers_get>)

Returns `{ data: { schedulers: { schedulerId: integer; name?: string; isArchived?: boolean; timezone?: string }[] } }`.

### `api.shifts.list(…)`

`GET /scheduler/v1/schedulers/{schedulerId}/shifts` · [docs](<https://developer.connecteam.com/reference/get_shifts_scheduler_v1_schedulers__schedulerid__shifts_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `schedulerId` | path | `integer` | yes |  |
| `startTime` | query | `integer` | yes | Unix seconds; at most 92 days before endTime. |
| `endTime` | query | `integer` | yes | Unix seconds. |
| `isOpenShift` | query | `boolean` | no |  |
| `isPublished` | query | `boolean` | no |  |
| `title` | query | `string` | no |  |
| `limit` | query | `integer` | no | 10 by default, at most 500. |

Yields `{ id: string; title?: string; startTime?: integer; endTime?: integer; timezone?: string; assignedUserIds?: integer[]; isOpenShift?: boolean; isPublished?: boolean }`.

Paged (`offset`), read with `for await`.

## Webhook

Header `x-webhook-secret` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/connecteam`.
