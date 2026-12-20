# Grain

Generated from [`src/catalogue/grain.ts`](../../src/catalogue/grain.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.grain.com/authentication.html>
- Import: `import { grain } from '0-integrations/catalogue/grain'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.grain.com/_/public-api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.grain` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://grain.com/_/public-api/oauth2/authorize`; the code is exchanged at `https://api.grain.com/_/public-api/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “The app acts as you, with the same access you have in Grain: it reads your recordings and their transcripts and downloads, and can rename, tag and share recordings, create, change and delete clips and playlists, add uploads and set up hooks.”

- Redirect URI: `<baseUrl>/callback/grain`.
- Scopes: none.
- Refresh: `https://api.grain.com/_/public-api/oauth2/token`.
- Revoke: none declared.

### Key

Use `signInWith(grain, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For your own Grain account: Grain's OAuth is for integrations other Grain users connect. Generate a Personal Access Token from Settings, Integrations, the API tab (not a Workspace Access Token). It acts as you, with the same access you have in Grain: it reads your recordings and their transcripts and downloads, can rename, tag and share recordings, create, change and delete clips and playlists, add uploads and set up hooks, and does not expire until you revoke it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.recordings.list(…)`

`POST /recordings` · [docs](<https://developers.grain.com/endpoints.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | `{ after_datetime?: string; before_datetime?: string; title_search?: string }` | no | Recordings by their start time (ISO 8601) and by words in their title. |

Yields `{ id: string; title?: string; start_datetime?: string; end_datetime?: string; duration_ms?: integer; source?: string; media_type?: string; share_state?: string }`.

Paged (`cursor`), read with `for await`.

### `api.recordings.get(…)`

`POST /recordings/{recording_id}` · [docs](<https://developers.grain.com/endpoints.html>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `recording_id` | path | `string` | yes |

Returns `{ id: string; title?: string; start_datetime?: string; end_datetime?: string; duration_ms?: integer; source?: string; media_type?: string; share_state?: string }`.

### `api.transcripts.get(…)`

`GET /recordings/{recording_id}/transcript` · [docs](<https://developers.grain.com/endpoints.html>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `recording_id` | path | `string` | yes |

Returns `{ speaker?: string; start?: integer; end?: integer; text?: string }[]`.
