# Webex

Generated from [`src/catalogue/webex.ts`](../../src/catalogue/webex.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.webex.com/docs/authentication>
- Import: `import { webex } from '0-integrations/catalogue/webex'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://webexapis.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.webex` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://webexapis.com/v1/authorize`; the code is exchanged at `https://webexapis.com/v1/access_token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “It needs a Webex Meetings subscription on an account backed by Cisco Webex Common Identity. Its scheduling permission also lets it change and delete your meetings, add, change and remove their invitees, which emails them unless the app says not to, and register people for them and change their registration status.”

- Redirect URI: `<baseUrl>/callback/webex`.
- Scopes: `spark:people_read`, `meeting:schedules_read`, `meeting:schedules_write`, `meeting:recordings_read`.
- Refresh: `https://webexapis.com/v1/access_token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.meetings.list(…)`

`GET /meetings` · [docs](<https://developer.webex.com/meeting/docs/api/v1/meetings/list-meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingType` | query | `string` (`meetingSeries`, `scheduledMeeting`, `meeting`) | no | meetingSeries by default; meeting lists ongoing and ended instances. |
| `state` | query | `string` (`active`, `scheduled`, `ready`, `lobby`, `inProgress`, `ended`, `missed`, `expired`) | no |  |
| `meetingSeriesId` | query | `string` | no |  |
| `from` | query | `string` | no | ISO 8601, inclusive. |
| `to` | query | `string` | no | ISO 8601, exclusive. |
| `max` | query | `number` | no | 10 by default, at most 100. |

Yields `{ id: string; meetingSeriesId?: string; title: string; meetingType: string; state: string; start: string; end?: string; webLink: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.meetings.get(…)`

`GET /meetings/{meetingId}` · [docs](<https://developer.webex.com/meeting/docs/api/v1/meetings/get-a-meeting>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `meetingId` | path | `string` | yes |

Returns `{ id: string; meetingSeriesId?: string; title: string; meetingType: string; state: string; start: string; end?: string; webLink: string }` (or `null` on 404).

### `api.recordings.list(…)`

`GET /recordings` · [docs](<https://developer.webex.com/meeting/docs/api/v1/recordings/list-recordings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | query | `string` | no |  |
| `from` | query | `string` | no | ISO 8601, inclusive. |
| `to` | query | `string` | no | ISO 8601, exclusive. |
| `max` | query | `number` | no | From 1 to 100. |

Yields `{ id: string; meetingId: string; topic: string; createTime: string; timeRecorded: string; playbackUrl: string; durationSeconds: number; status: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.meetings.create(…)`

`POST /meetings` · [docs](<https://developer.webex.com/meeting/docs/api/v1/meetings/create-a-meeting>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | `string` | yes |  |
| `start` | body | `string` | yes | ISO 8601; 10 minutes to 23 hours 59 before end. |
| `end` | body | `string` | yes | ISO 8601. |
| `agenda` | body | `string` | no |  |
| `timezone` | body | `string` | no | An IANA time zone. |
| `recurrence` | body | `string` | no | An RFC 2445 rule, for a meeting series. |
| `sendEmail` | body | `boolean` | no | false sends no email to the host and invitees; true by default. |
| `invitees` | body | `{ email: string; displayName?: string; coHost?: boolean }[]` | no | At most 1000. |

Returns `{ id: string; meetingSeriesId?: string; title: string; meetingType: string; state: string; start: string; end?: string; webLink: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-webex-signature`, any `SHA-256` piece.

Webhook endpoint: `<baseUrl>/webhooks/webex`.
