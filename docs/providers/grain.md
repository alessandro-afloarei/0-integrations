# Grain

Generated from [`src/catalogue/grain.ts`](../../src/catalogue/grain.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `grain`, imported from `0-integrations/catalogue/grain`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.grain.com/authentication.html
- Base URL: `https://api.grain.com/_/public-api/v2`

## Sign-in

### OAuth 2

The person consents at `https://grain.com/_/public-api/oauth2/authorize`; the code is exchanged at `https://api.grain.com/_/public-api/oauth2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Grain account: Grain's OAuth is for integrations other Grain users connect. Generate a Personal Access Token from Settings, Integrations, the API tab (not a Workspace Access Token). It acts as you, with the same access you have in Grain: it reads your recordings and their transcripts and downloads, can rename, tag and share recordings, create, change and delete clips and playlists, add uploads and set up hooks, and does not expire until you revoke it. |

Before consenting, the person reads: “The app acts as you, with the same access you have in Grain: it reads your recordings and their transcripts and downloads, and can rename, tag and share recordings, create, change and delete clips and playlists, add uploads and set up hooks.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.grain.com/_/public-api/oauth2/token`.
- Revoke: none declared.

```ts
import { grain } from '0-integrations/catalogue/grain';

// In integrations({ ... }):
entries: [grain],
oauth: { grain: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/grain; the person starts with a form posted to https://app.example.com/api/integrations/connect/grain.
const api = await app.open(grain, connectionId, owner);
const answer = await api?.recordings.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Grain account: Grain's OAuth is for integrations other Grain users connect. Generate a Personal Access Token from Settings, Integrations, the API tab (not a Workspace Access Token). It acts as you, with the same access you have in Grain: it reads your recordings and their transcripts and downloads, can rename, tag and share recordings, create, change and delete clips and playlists, add uploads and set up hooks, and does not expire until you revoke it. |

```ts
import { grain } from '0-integrations/catalogue/grain';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(grain, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/grain.
const api = await app.open(grain, connectionId, owner);
const answer = await api?.recordings.list();
```

## Operations

A key ending in `?` may be missing or null.

### `recordings.list`

`POST /recordings` · [docs](https://developers.grain.com/endpoints.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | an object with `after_datetime?` (a string), `before_datetime?` (a string), `title_search?` (a string) | no | Recordings by their start time (ISO 8601) and by words in their title. |

Returns an object with `recordings` (a list, each an object with `id` (a string), `title?` (a string), `start_datetime?` (a string), `end_datetime?` (a string), `duration_ms?` (an integer), `source?` (a string), `media_type?` (a string), `share_state?` (a string)).

Paged (`cursor`): a walk reads the records at `recordings`.

### `recordings.get`

`POST /recordings/{recording_id}` · [docs](https://developers.grain.com/endpoints.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `recording_id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `start_datetime?` (a string), `end_datetime?` (a string), `duration_ms?` (an integer), `source?` (a string), `media_type?` (a string), `share_state?` (a string).

### `transcripts.get`

`GET /recordings/{recording_id}/transcript` · [docs](https://developers.grain.com/endpoints.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `recording_id` | path | a string | yes |  |

Returns a list, each an object with `speaker?` (a string), `start?` (an integer), `end?` (an integer), `text?` (a string).
