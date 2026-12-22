# Transloadit

Generated from [`src/catalogue/transloadit.ts`](../../src/catalogue/transloadit.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://transloadit.com/docs/api/authentication>
- Import: `import { transloadit } from '0-integrations/catalogue/transloadit'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api2.transloadit.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.transloadit` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://transloadit.com/c/oauth/authorize`; the code is exchanged at `https://api2.transloadit.com/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Transloadit's Storage reads need write access too, so the app could also move and rename the files and folders of the Workspace you approve, and delete its assets.”

- Redirect URI: `<baseUrl>/callback/transloadit`.
- Scopes: `dam:read`, `dam:write`.
- Refresh: `https://api2.transloadit.com/token`.
- Revoke: RFC 7009 at `https://api2.transloadit.com/oauth/revoke`, sending refresh token, else access token.

### Token

Use `signInWith(transloadit, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://api2.transloadit.com/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `authKey` | Auth Key | the user | An Auth Key you create in the Workspace's Console, allowed only the dam:read and dam:write scopes. A canceled Workspace cannot sign in with it. |
| `authSecret` | Auth Secret | the user, secret | That Auth Key's secret. Keep it on your server. |

- Scopes: `dam:read`, `dam:write`.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.assets.list(…)`

`GET /dam/assets` · [docs](<https://transloadit.com/docs/api/dam-assets-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `params` | query | `string` | yes | A JSON object, `{}` at least, of `prefix`, `search`, `limit` (100 by default, at most 500) and `cursor` (the last `next_cursor`, with the same prefix and search). |

Returns `{ assets: { asset_id: string; version_id?: string; path?: string; mime?: string; size?: integer; sha256?: string; workspace?: string }[]; next_cursor?: string; workspace?: string }`.

### `api.assets.get(…)`

`GET /dam/assets/{assetId}` · [docs](<https://transloadit.com/docs/api/dam-assets-asset-id-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `assetId` | path | `string` | yes | 22 characters. |
| `params` | query | `string` | yes | A JSON object, `{}` at least; `version_id` reads a retained version. |

Returns `{ asset: { asset_id: string; version_id?: string; path?: string; mime?: string; size?: integer; sha256?: string; workspace?: string } }`.

### `api.folders.list(…)`

`GET /dam/folders` · [docs](<https://transloadit.com/docs/api/dam-folders-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `params` | query | `string` | yes | A JSON object, `{}` at least, of `prefix`, `search`, `limit` (100 by default, at most 500) and `cursor` (the last `next_cursor`, with the same prefix and search). |

Returns `{ folders: { path: string }[]; next_cursor?: string }`.
