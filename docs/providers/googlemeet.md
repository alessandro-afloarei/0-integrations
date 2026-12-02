# Google Meet

Generated from [`src/catalogue/googlemeet.ts`](../../src/catalogue/googlemeet.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.google.com/workspace/meet/api/guides/authenticate-authorize>
- Id: `googlemeet`, imported from `0-integrations/catalogue/googlemeet`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://meet.googleapis.com/v2`
- The `userinfo` base: `https://openidconnect.googleapis.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.googlemeet` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Reads every Meet meeting space you can reach, its members and its conferences: who took part, transcripts with the words spoken, and the details of recordings and of Gemini's notes. It also gives the app your Google account's id and email address.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/googlemeet`.
- Scopes asked: `openid`, `email`, `https://www.googleapis.com/auth/meetings.space.readonly`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conferenceRecords.list(…)`

`GET /conferenceRecords` · [docs](<https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | 25 by default, at most 100. |

Yields each record: an object with `name` (a string), `startTime` (a string), `endTime?` (a string), `expireTime?` (a string), `space?` (a string).

Paged (`cursor`), read with `for await`.

### `api.conferenceRecords.get(…)`

`GET /conferenceRecords/{conferenceRecord}` · [docs](<https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conferenceRecord` | path | a string | yes | The id after `conferenceRecords/` in a conference record's `name`. |

Returns an object with `name` (a string), `startTime` (a string), `endTime?` (a string), `expireTime?` (a string), `space?` (a string).

### `api.recordings.list(…)`

`GET /conferenceRecords/{conferenceRecord}/recordings` · [docs](<https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords.recordings/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conferenceRecord` | path | a string | yes | The id after `conferenceRecords/` in a conference record's `name`. |
| `pageSize` | query | an integer | no | 10 by default, at most 100. |

Yields each record: an object with `name` (a string), `state?` (a string), `startTime?` (a string), `endTime?` (a string), `driveDestination?` (an object with `file?` (a string)).

Paged (`cursor`), read with `for await`.
