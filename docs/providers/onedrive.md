# OneDrive

Generated from [`src/catalogue/onedrive.ts`](../../src/catalogue/onedrive.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/permissions_reference>
- Id: `onedrive`, imported from `0-integrations/catalogue/onedrive`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://graph.microsoft.com/v1.0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.onedrive` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://login.microsoftonline.com/common/oauth2/v2.0/authorize`; the code is exchanged at `https://login.microsoftonline.com/common/oauth2/v2.0/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “It can read all your OneDrive files, their contents included, and on a personal Microsoft account the files shared with you too.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/onedrive`.
- Scopes asked: `offline_access`, `User.Read`, `Files.Read`.
- Refresh: a grant with a refresh token is refreshed at `https://login.microsoftonline.com/common/oauth2/v2.0/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.drives.list(…)`

`GET /me/drives` · [docs](<https://learn.microsoft.com/en-us/graph/api/drive-list?view=graph-rest-1.0>)

Yields each record: an object with `id` (a string), `name?` (a string), `driveType?` (a string), `createdDateTime?` (a string), `lastModifiedDateTime?` (a string), `quota?` (an object with `total?` (an integer), `used?` (an integer), `remaining?` (an integer), `state?` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.items.list(…)`

`GET /me/drive/items/{itemId}/children` · [docs](<https://learn.microsoft.com/en-us/graph/api/driveitem-list-children?view=graph-rest-1.0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | a string | yes | A file's or folder's id, as an item's `id` answers it. |

Yields each record: an object with `id` (a string), `name?` (a string), `size?` (an integer), `createdDateTime?` (a string), `lastModifiedDateTime?` (a string), `parentReference?` (an object with `id?` (a string), `driveId?` (a string)), `file?` (an object with `mimeType?` (a string)), `folder?` (an object with `childCount?` (an integer)).

Paged (`nextUrl`), read with `for await`.

### `api.items.get(…)`

`GET /me/drive/items/{itemId}` · [docs](<https://learn.microsoft.com/en-us/graph/api/driveitem-get?view=graph-rest-1.0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | a string | yes | A file's or folder's id, as an item's `id` answers it. |

Returns an object with `id` (a string), `name?` (a string), `size?` (an integer), `createdDateTime?` (a string), `lastModifiedDateTime?` (a string), `parentReference?` (an object with `id?` (a string), `driveId?` (a string)), `file?` (an object with `mimeType?` (a string)), `folder?` (an object with `childCount?` (an integer)).

### `api.versions.list(…)`

`GET /me/drive/items/{itemId}/versions` · [docs](<https://learn.microsoft.com/en-us/graph/api/driveitem-list-versions?view=graph-rest-1.0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | a string | yes | A file's or folder's id, as an item's `id` answers it. |

Returns an object with `value` (a list, each an object with `id` (a string), `lastModifiedDateTime?` (a string), `size?` (an integer)).

### `api.items.download(…)`

`GET /me/drive/items/{itemId}/content` · [docs](<https://learn.microsoft.com/en-us/graph/api/driveitem-get-content?view=graph-rest-1.0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | a string | yes |  |

Returns the provider's `Response`, body unread.
