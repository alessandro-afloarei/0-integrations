# Google Meet

Generated from [`src/catalogue/googlemeet.ts`](../../src/catalogue/googlemeet.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.google.com/workspace/meet/api/guides/authenticate-authorize>
- Import: `import { googlemeet } from '0-integrations/catalogue/googlemeet'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://meet.googleapis.com/v2`
- Base `userinfo`: `https://openidconnect.googleapis.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.googlemeet` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Reads every Meet meeting space you can reach, its members and its conferences: who took part, transcripts with the words spoken, and the details of recordings and of Gemini's notes. It also gives the app your Google account's id and email address.”

- Redirect URI: `<baseUrl>/callback/googlemeet`.
- Scopes: `openid`, `email`, `https://www.googleapis.com/auth/meetings.space.readonly`.
- Refresh: `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conferenceRecords.list(…)`

`GET /conferenceRecords` · [docs](<https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ name: string; startTime: string; endTime?: string; expireTime?: string; space?: string }`.

Paged (`cursor`), read with `for await`.

### `api.conferenceRecords.get(…)`

`GET /conferenceRecords/{conferenceRecord}` · [docs](<https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conferenceRecord` | path | `string` | yes | The id after `conferenceRecords/` in a conference record's `name`. |

Returns `{ name: string; startTime: string; endTime?: string; expireTime?: string; space?: string }`.

### `api.recordings.list(…)`

`GET /conferenceRecords/{conferenceRecord}/recordings` · [docs](<https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords.recordings/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conferenceRecord` | path | `string` | yes | The id after `conferenceRecords/` in a conference record's `name`. |
| `pageSize` | query | `integer` | no | 10 by default, at most 100. |

Yields `{ name: string; state?: string; startTime?: string; endTime?: string; driveDestination?: { file?: string } }`.

Paged (`cursor`), read with `for await`.
