# GoTo Meeting

Generated from [`src/catalogue/gotomeeting.ts`](../../src/catalogue/gotomeeting.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.goto.com/guides/Authentication/03_HOW_accessToken/>
- Id: `gotomeeting`, imported from `0-integrations/catalogue/gotomeeting`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.getgo.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.gotomeeting` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://authentication.logmeininc.com/oauth/authorize`; the code is exchanged at `https://authentication.logmeininc.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/gotomeeting`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://authentication.logmeininc.com/oauth/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.meetings.list(…)`

`GET /G2M/rest/upcomingMeetings` · [docs](<https://developer.goto.com/GoToMeetingV1#operation/getUpcomingMeetings>)

Returns a list, each an object with `meetingId` (a string), `subject` (a string), `status` (a string), `meetingType?` (a string), `startTime` (a string), `endTime` (a string), `joinURL` (a string), `organizerKey` (a string).

### `api.meetings.get(…)`

`GET /G2M/rest/meetings/{meetingId}` · [docs](<https://developer.goto.com/GoToMeetingV1#operation/getMeeting>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | an integer | yes |  |

Returns a list, each an object with `meetingId` (an integer), `subject` (a string), `status` (a string), `meetingType` (a string), `startTime` (a string), `endTime` (a string), `joinURL` (a string), or `null` when it is not found.

### `api.meetings.create(…)`

`POST /G2M/rest/meetings` · [docs](<https://developer.goto.com/GoToMeetingV1#operation/createMeeting>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | a string | yes | 100 characters at most. |
| `starttime` | body | a string | yes | A future ISO 8601 UTC time. |
| `endtime` | body | a string | yes | A future ISO 8601 UTC time. |
| `passwordrequired` | body | a boolean | yes |  |
| `conferencecallinfo` | body | a string | yes | PSTN, Free, Hybrid, Private or VoIP. |
| `meetingtype` | body | a string, one of `immediate`, `recurring`, `scheduled` | yes |  |
| `timezonekey` | body | a string | yes | Deprecated: send an empty string. |
| `coorganizerKeys` | body | a list, each a string | no |  |

Returns a list, each an object with `meetingid` (an integer), `joinURL` (a string), `maxParticipants` (an integer), `conferenceCallInfo` (a string).

### `api.meetings.update(…)`

`PUT /G2M/rest/meetings/{meetingId}` · [docs](<https://developer.goto.com/GoToMeetingV1#operation/updateMeeting>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | an integer | yes |  |
| `subject` | body | a string | yes | 100 characters at most. |
| `starttime` | body | a string | yes | A future ISO 8601 UTC time. |
| `endtime` | body | a string | yes | A future ISO 8601 UTC time. |
| `passwordrequired` | body | a boolean | yes |  |
| `conferencecallinfo` | body | a string | yes | PSTN, Free, Hybrid, Private or VoIP. |
| `meetingtype` | body | a string, one of `immediate`, `recurring`, `scheduled` | yes |  |
| `timezonekey` | body | a string | yes | Deprecated: send an empty string. |
| `coorganizerKeys` | body | a list, each a string | no |  |

Returns the answer as the provider sends it, or `null` when it is empty.
