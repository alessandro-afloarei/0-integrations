# Grain

Generated from [`src/catalogue/grain.ts`](../../src/catalogue/grain.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.grain.com/authentication.html>
- Id: `grain`, imported from `0-integrations/catalogue/grain`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.grain.com/_/public-api/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.grain` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://grain.com/_/public-api/oauth2/authorize`; the code is exchanged at `https://api.grain.com/_/public-api/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “The app acts as you, with the same access you have in Grain: it reads your recordings and their transcripts and downloads, and can rename, tag and share recordings, create, change and delete clips and playlists, add uploads and set up hooks.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/grain`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.grain.com/_/public-api/oauth2/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(grain, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Grain account: Grain's OAuth is for integrations other Grain users connect. Generate a Personal Access Token from Settings, Integrations, the API tab (not a Workspace Access Token). It acts as you, with the same access you have in Grain: it reads your recordings and their transcripts and downloads, can rename, tag and share recordings, create, change and delete clips and playlists, add uploads and set up hooks, and does not expire until you revoke it. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.recordings.list(…)`

`POST /recordings` · [docs](<https://developers.grain.com/endpoints.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | an object with `after_datetime?` (a string), `before_datetime?` (a string), `title_search?` (a string) | no | Recordings by their start time (ISO 8601) and by words in their title. |

Yields each record: an object with `id` (a string), `title?` (a string), `start_datetime?` (a string), `end_datetime?` (a string), `duration_ms?` (an integer), `source?` (a string), `media_type?` (a string), `share_state?` (a string).

Paged (`cursor`), read with `for await`.

### `api.recordings.get(…)`

`POST /recordings/{recording_id}` · [docs](<https://developers.grain.com/endpoints.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `recording_id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `start_datetime?` (a string), `end_datetime?` (a string), `duration_ms?` (an integer), `source?` (a string), `media_type?` (a string), `share_state?` (a string).

### `api.transcripts.get(…)`

`GET /recordings/{recording_id}/transcript` · [docs](<https://developers.grain.com/endpoints.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `recording_id` | path | a string | yes |  |

Returns a list, each an object with `speaker?` (a string), `start?` (an integer), `end?` (an integer), `text?` (a string).
