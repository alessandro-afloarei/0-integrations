# OneDrive

Generated from [`src/catalogue/onedrive.ts`](../../src/catalogue/onedrive.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/permissions_reference>
- Import: `import { onedrive } from '0-integrations/catalogue/onedrive'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://graph.microsoft.com/v1.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.onedrive` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://login.microsoftonline.com/common/oauth2/v2.0/authorize`; the code is exchanged at `https://login.microsoftonline.com/common/oauth2/v2.0/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “It can read all your OneDrive files, their contents included, and on a personal Microsoft account the files shared with you too.”

- Redirect URI: `<baseUrl>/callback/onedrive`.
- Scopes: `offline_access`, `User.Read`, `Files.Read`.
- Refresh: `https://login.microsoftonline.com/common/oauth2/v2.0/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.drives.list(…)`

`GET /me/drives` · [docs](<https://learn.microsoft.com/en-us/graph/api/drive-list?view=graph-rest-1.0>)

Yields `{ id: string; name?: string; driveType?: string; createdDateTime?: string; lastModifiedDateTime?: string; quota?: { total?: integer; used?: integer; remaining?: integer; state?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.items.list(…)`

`GET /me/drive/items/{itemId}/children` · [docs](<https://learn.microsoft.com/en-us/graph/api/driveitem-list-children?view=graph-rest-1.0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | `string` | yes | A file's or folder's id, as an item's `id` answers it. |

Yields `{ id: string; name?: string; size?: integer; createdDateTime?: string; lastModifiedDateTime?: string; parentReference?: { id?: string; driveId?: string }; file?: { mimeType?: string }; folder?: { childCount?: integer } }`.

Paged (`nextUrl`), read with `for await`.

### `api.items.get(…)`

`GET /me/drive/items/{itemId}` · [docs](<https://learn.microsoft.com/en-us/graph/api/driveitem-get?view=graph-rest-1.0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | `string` | yes | A file's or folder's id, as an item's `id` answers it. |

Returns `{ id: string; name?: string; size?: integer; createdDateTime?: string; lastModifiedDateTime?: string; parentReference?: { id?: string; driveId?: string }; file?: { mimeType?: string }; folder?: { childCount?: integer } }`.

### `api.versions.list(…)`

`GET /me/drive/items/{itemId}/versions` · [docs](<https://learn.microsoft.com/en-us/graph/api/driveitem-list-versions?view=graph-rest-1.0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | `string` | yes | A file's or folder's id, as an item's `id` answers it. |

Returns `{ value: { id: string; lastModifiedDateTime?: string; size?: integer }[] }`.

### `api.items.download(…)`

`GET /me/drive/items/{itemId}/content` · [docs](<https://learn.microsoft.com/en-us/graph/api/driveitem-get-content?view=graph-rest-1.0>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `itemId` | path | `string` | yes |

Returns unread `Response`.
