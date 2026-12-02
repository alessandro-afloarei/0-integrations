# Webex

Generated from [`src/catalogue/webex.ts`](../../src/catalogue/webex.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `webex`, imported from `0-integrations/catalogue/webex`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.webex.com/docs/authentication
- Base URL: `https://webexapis.com/v1`

## Sign-in

### OAuth 2

The person consents at `https://webexapis.com/v1/authorize`; the code is exchanged at `https://webexapis.com/v1/access_token`.

Before consenting, the person reads: “It needs a Webex Meetings subscription on an account backed by Cisco Webex Common Identity. Its scheduling permission also lets it change and delete your meetings, add, change and remove their invitees, which emails them unless the app says not to, and register people for them and change their registration status.”

- Scopes asked: `spark:people_read`, `meeting:schedules_read`, `meeting:schedules_write`, `meeting:recordings_read`.
- Refresh: a grant with a refresh token is refreshed at `https://webexapis.com/v1/access_token`.
- Revoke: none declared.

```ts
import { webex } from '0-integrations/catalogue/webex';

// In integrations({ ... }):
entries: [webex],
oauth: { webex: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/webex; the person starts with a form posted to https://app.example.com/api/integrations/connect/webex.
const api = await app.open(webex, connectionId, owner);
const answer = await api?.meetings.list();
```

## Operations

A key ending in `?` may be missing or null.

### `meetings.list`

`GET /meetings` · [docs](https://developer.webex.com/meeting/docs/api/v1/meetings/list-meetings)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingType` | query | a string, one of `meetingSeries`, `scheduledMeeting`, `meeting` | no | meetingSeries by default; meeting lists ongoing and ended instances. |
| `state` | query | a string, one of `active`, `scheduled`, `ready`, `lobby`, `inProgress`, `ended`, `missed`, `expired` | no |  |
| `meetingSeriesId` | query | a string | no |  |
| `from` | query | a string | no | ISO 8601, inclusive. |
| `to` | query | a string | no | ISO 8601, exclusive. |
| `max` | query | a number | no | 10 by default, at most 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `meetingSeriesId?` (a string), `title` (a string), `meetingType` (a string), `state` (a string), `start` (a string), `end?` (a string), `webLink` (a string)).

Paged (`linkHeader`): a walk reads the records at `items`.

### `meetings.get`

`GET /meetings/{meetingId}` · [docs](https://developer.webex.com/meeting/docs/api/v1/meetings/get-a-meeting)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns an object with `id` (a string), `meetingSeriesId?` (a string), `title` (a string), `meetingType` (a string), `state` (a string), `start` (a string), `end?` (a string), `webLink` (a string), or null when it is not found.

### `recordings.list`

`GET /recordings` · [docs](https://developer.webex.com/meeting/docs/api/v1/recordings/list-recordings)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | query | a string | no |  |
| `from` | query | a string | no | ISO 8601, inclusive. |
| `to` | query | a string | no | ISO 8601, exclusive. |
| `max` | query | a number | no | From 1 to 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `meetingId` (a string), `topic` (a string), `createTime` (a string), `timeRecorded` (a string), `playbackUrl` (a string), `durationSeconds` (a number), `status` (a string)).

Paged (`linkHeader`): a walk reads the records at `items`.

### `meetings.create`

`POST /meetings` · [docs](https://developer.webex.com/meeting/docs/api/v1/meetings/create-a-meeting)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | yes |  |
| `start` | body | a string | yes | ISO 8601; 10 minutes to 23 hours 59 before end. |
| `end` | body | a string | yes | ISO 8601. |
| `agenda` | body | a string | no |  |
| `timezone` | body | a string | no | An IANA time zone. |
| `recurrence` | body | a string | no | An RFC 2445 rule, for a meeting series. |
| `sendEmail` | body | a boolean | no | false sends no email to the host and invitees; true by default. |
| `invitees` | body | a list, each an object with `email` (a string), `displayName?` (a string), `coHost?` (a boolean) | no | At most 1000. |

Returns an object with `id` (a string), `meetingSeriesId?` (a string), `title` (a string), `meetingType` (a string), `state` (a string), `start` (a string), `end?` (a string), `webLink` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-webex-signature` header, any of its `SHA-256` pieces.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/webex` once `webhooks: { secrets: { webex: secret } }` holds the secret.
