# Dropbox

Generated from [`src/catalogue/dropbox.ts`](../../src/catalogue/dropbox.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.dropboxapi.com/dropbox-api/docs/get-started/authorization>
- Import: `import { dropbox } from '0-integrations/catalogue/dropbox'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.dropboxapi.com/2`
- Base `content`: `https://content.dropboxapi.com/2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.dropbox` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://www.dropbox.com/oauth2/authorize`; the code is exchanged at `https://api.dropboxapi.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Depending on how the app was registered, it reaches only its own folder in your Dropbox's Apps folder, or everything in your Dropbox. There it can read your files and their contents, and add, overwrite, delete, move and copy files and folders; sharing needs permissions it does not ask for.”

- Redirect URI: `<baseUrl>/callback/dropbox`.
- Scopes: `account_info.read`, `files.metadata.read`, `files.content.read`, `files.content.write`.
- Refresh: `https://api.dropboxapi.com/oauth2/token`.
- Revoke: `POST /auth/token/revoke` with the access token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.files.get(…)`

`POST /files/get_metadata` · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/get-metadata>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | `string` | yes | The path (`/a/b.txt`) or the id (`id:…`) of a file or folder. |

Returns `{ ".tag": string; name: string; id: string; path_display?: string; size?: integer; rev?: string; server_modified?: string; content_hash?: string }`.

### `api.revisions.list(…)`

`POST /files/list_revisions` · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/list-revisions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | `string` | yes | The path of the file. |
| `limit` | body | `integer` | no | 10 by default. |

Yields `{ id: string; name: string; rev: string; size: integer; client_modified: string; server_modified: string; path_display?: string; content_hash?: string }`.

Paged (`last`), read with `for await`.

### `api.usage.get(…)`

`POST /users/get_space_usage` · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/users/get-space-usage>)

Returns `{ used: integer; allocation: { ".tag": string; allocated?: integer } }`.

### `api.folders.create(…)`

`POST /files/create_folder_v2` · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/create-folder-v-2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | `string` | yes | The new folder's path, starting with `/`. |
| `autorename` | body | `false` | yes | A path in use is refused, never renamed. |

Returns `{ metadata: { id: string; name: string; path_display?: string; path_lower?: string } }`.

### `api.files.download(…)`

`POST /files/download` on the `content` base (`https://content.dropboxapi.com/2`) · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/download>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `dropbox-api-arg` | header | `string` | yes | The arguments as JSON, `{"path":"/a/b.txt"}` (or an `id:…`); any character past ASCII written as a \\uXXXX escape. |

Returns unread `Response`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-dropbox-signature`.
Handshake echoes query `challenge` as text (unsigned).

Webhook endpoint: `<baseUrl>/webhooks/dropbox`.
