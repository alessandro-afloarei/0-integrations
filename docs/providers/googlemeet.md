# Google Meet

Generated from [`src/catalogue/googlemeet.ts`](../../src/catalogue/googlemeet.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `googlemeet`, imported from `0-integrations/catalogue/googlemeet`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.google.com/workspace/meet/api/guides/authenticate-authorize
- Base URL: `https://meet.googleapis.com/v2`

## Sign-in

### OAuth 2

The person consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`.

Before consenting, the person reads: “Reads every Meet meeting space you can reach, its members and its conferences: who took part, transcripts with the words spoken, and the details of recordings and of Gemini's notes. It also gives the app your Google account's id and email address.”

- Scopes asked: `openid`, `email`, `https://www.googleapis.com/auth/meetings.space.readonly`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

```ts
import { googlemeet } from '0-integrations/catalogue/googlemeet';

// In integrations({ ... }):
entries: [googlemeet],
oauth: { googlemeet: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/googlemeet; the person starts with a form posted to https://app.example.com/api/integrations/connect/googlemeet.
const api = await app.open(googlemeet, connectionId, owner);
const answer = await api?.conferenceRecords.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conferenceRecords.list`

`GET /conferenceRecords` · [docs](https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `conferenceRecords` (a list, each an object with `name` (a string), `startTime` (a string), `endTime?` (a string), `expireTime?` (a string), `space?` (a string)).

Paged (`cursor`): a walk reads the records at `conferenceRecords`.

### `conferenceRecords.get`

`GET /conferenceRecords/{conferenceRecord}` · [docs](https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conferenceRecord` | path | a string | yes | The id after `conferenceRecords/` in a conference record's `name`. |

Returns an object with `name` (a string), `startTime` (a string), `endTime?` (a string), `expireTime?` (a string), `space?` (a string).

### `recordings.list`

`GET /conferenceRecords/{conferenceRecord}/recordings` · [docs](https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords.recordings/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conferenceRecord` | path | a string | yes | The id after `conferenceRecords/` in a conference record's `name`. |
| `pageSize` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `recordings` (a list, each an object with `name` (a string), `state?` (a string), `startTime?` (a string), `endTime?` (a string), `driveDestination?` (an object with `file?` (a string))).

Paged (`cursor`): a walk reads the records at `recordings`.
