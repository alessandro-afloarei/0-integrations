# GoTo Meeting

Generated from [`src/catalogue/gotomeeting.ts`](../../src/catalogue/gotomeeting.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.goto.com/guides/Authentication/03_HOW_accessToken/>
- Import: `import { gotomeeting } from '0-integrations/catalogue/gotomeeting'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.getgo.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.gotomeeting` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://authentication.logmeininc.com/oauth/authorize`; the code is exchanged at `https://authentication.logmeininc.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/gotomeeting`.
- Scopes: none.
- Refresh: `https://authentication.logmeininc.com/oauth/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.meetings.list(…)`

`GET /G2M/rest/upcomingMeetings` · [docs](<https://developer.goto.com/GoToMeetingV1#operation/getUpcomingMeetings>)

Returns `{ meetingId: string; subject: string; status: string; meetingType?: string; startTime: string; endTime: string; joinURL: string; organizerKey: string }[]`.

### `api.meetings.get(…)`

`GET /G2M/rest/meetings/{meetingId}` · [docs](<https://developer.goto.com/GoToMeetingV1#operation/getMeeting>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `meetingId` | path | `integer` | yes |

Returns `{ meetingId: integer; subject: string; status: string; meetingType: string; startTime: string; endTime: string; joinURL: string }[]` (or `null` on 404).

### `api.meetings.create(…)`

`POST /G2M/rest/meetings` · [docs](<https://developer.goto.com/GoToMeetingV1#operation/createMeeting>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | `string` | yes | 100 characters at most. |
| `starttime` | body | `string` | yes | A future ISO 8601 UTC time. |
| `endtime` | body | `string` | yes | A future ISO 8601 UTC time. |
| `passwordrequired` | body | `boolean` | yes |  |
| `conferencecallinfo` | body | `string` | yes | PSTN, Free, Hybrid, Private or VoIP. |
| `meetingtype` | body | `string` (`immediate`, `recurring`, `scheduled`) | yes |  |
| `timezonekey` | body | `string` | yes | Deprecated: send an empty string. |
| `coorganizerKeys` | body | `string[]` | no |  |

Returns `{ meetingid: integer; joinURL: string; maxParticipants: integer; conferenceCallInfo: string }[]`.

### `api.meetings.update(…)`

`PUT /G2M/rest/meetings/{meetingId}` · [docs](<https://developer.goto.com/GoToMeetingV1#operation/updateMeeting>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | `integer` | yes |  |
| `subject` | body | `string` | yes | 100 characters at most. |
| `starttime` | body | `string` | yes | A future ISO 8601 UTC time. |
| `endtime` | body | `string` | yes | A future ISO 8601 UTC time. |
| `passwordrequired` | body | `boolean` | yes |  |
| `conferencecallinfo` | body | `string` | yes | PSTN, Free, Hybrid, Private or VoIP. |
| `meetingtype` | body | `string` (`immediate`, `recurring`, `scheduled`) | yes |  |
| `timezonekey` | body | `string` | yes | Deprecated: send an empty string. |
| `coorganizerKeys` | body | `string[]` | no |  |

Returns provider response as-is (or `null` when empty).
