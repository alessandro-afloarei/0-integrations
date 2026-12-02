# Dropbox

Generated from [`src/catalogue/dropbox.ts`](../../src/catalogue/dropbox.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.dropboxapi.com/dropbox-api/docs/get-started/authorization>
- Id: `dropbox`, imported from `0-integrations/catalogue/dropbox`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.dropboxapi.com/2`
- The `content` base: `https://content.dropboxapi.com/2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.dropbox` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://www.dropbox.com/oauth2/authorize`; the code is exchanged at `https://api.dropboxapi.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Depending on how the app was registered, it reaches only its own folder in your Dropbox's Apps folder, or everything in your Dropbox. There it can read your files and their contents, and add, overwrite, delete, move and copy files and folders; sharing needs permissions it does not ask for.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/dropbox`.
- Scopes asked: `account_info.read`, `files.metadata.read`, `files.content.read`, `files.content.write`.
- Refresh: a grant with a refresh token is refreshed at `https://api.dropboxapi.com/oauth2/token`.
- Revoke: a call carrying the access token, `POST /auth/token/revoke`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.files.get(…)`

`POST /files/get_metadata` · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/get-metadata>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | a string | yes | The path (`/a/b.txt`) or the id (`id:…`) of a file or folder. |

Returns an object with `.tag` (a string), `name` (a string), `id` (a string), `path_display?` (a string), `size?` (an integer), `rev?` (a string), `server_modified?` (a string), `content_hash?` (a string).

### `api.revisions.list(…)`

`POST /files/list_revisions` · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/list-revisions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | a string | yes | The path of the file. |
| `limit` | body | an integer | no | 10 by default. |

Yields each record: an object with `id` (a string), `name` (a string), `rev` (a string), `size` (an integer), `client_modified` (a string), `server_modified` (a string), `path_display?` (a string), `content_hash?` (a string).

Paged (`last`), read with `for await`.

### `api.usage.get(…)`

`POST /users/get_space_usage` · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/users/get-space-usage>)

Returns an object with `used` (an integer), `allocation` (an object with `.tag` (a string), `allocated?` (an integer)).

### `api.folders.create(…)`

`POST /files/create_folder_v2` · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/create-folder-v-2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | a string | yes | The new folder's path, starting with `/`. |
| `autorename` | body | `false` | yes | A path in use is refused, never renamed. |

Returns an object with `metadata` (an object with `id` (a string), `name` (a string), `path_display?` (a string), `path_lower?` (a string)).

### `api.files.download(…)`

`POST /files/download` on the `content` base (`https://content.dropboxapi.com/2`) · [docs](<https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/download>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `dropbox-api-arg` | header | a string | yes | The arguments as JSON, `{"path":"/a/b.txt"}` (or an `id:…`); any character past ASCII written as a \\uXXXX escape. |

Returns the provider's `Response`, body unread.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-dropbox-signature` header.
A handshake is answered with the `challenge` query parameter as text; it carries no signature.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/dropbox`.
