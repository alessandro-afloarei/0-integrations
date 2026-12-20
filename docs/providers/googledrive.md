# Google Drive

Generated from [`src/catalogue/googledrive.ts`](../../src/catalogue/googledrive.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.google.com/workspace/drive/api/guides/api-specific-auth>
- Import: `import { googledrive } from '0-integrations/catalogue/googledrive'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://www.googleapis.com/drive/v3`
- Base `upload`: `https://www.googleapis.com/upload/drive/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.googledrive` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “It reaches only the Drive files this app creates and the ones you open or pick with it, and on those it could also share, publish, move, rename, overwrite or delete.”

- Redirect URI: `<baseUrl>/callback/googledrive`.
- Scopes: `https://www.googleapis.com/auth/drive.file` (all required).
- Refresh: `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.files.get(…)`

`GET /files/{fileId}` · [docs](<https://developers.google.com/workspace/drive/api/reference/rest/v3/files/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | `string` | yes | The file's id, as a file's `id` answers it. |
| `fields` | query | `"id,name,mimeType,size,createdTime,modifiedTime,md5Checksum,parents"` | yes |  |

Returns `{ id: string; name?: string; mimeType?: string; size?: string; createdTime?: string; modifiedTime?: string; md5Checksum?: string; parents?: string[] }`.

### `api.revisions.list(…)`

`GET /files/{fileId}/revisions` · [docs](<https://developers.google.com/workspace/drive/api/reference/rest/v3/revisions/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | `string` | yes | The file's id, as a file's `id` answers it. |
| `pageSize` | query | `integer` | no | 200 by default, at most 1000. |
| `fields` | query | `"nextPageToken,revisions(id,mimeType,modifiedTime,size,md5Checksum,originalFilename)"` | yes |  |

Yields `{ id: string; mimeType?: string; modifiedTime?: string; size?: string; md5Checksum?: string; originalFilename?: string }`.

Paged (`cursor`), read with `for await`.

### `api.quota.get(…)`

`GET /about` · [docs](<https://developers.google.com/workspace/drive/api/reference/rest/v3/about/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `fields` | query | `"storageQuota"` | yes |

Returns `{ storageQuota?: { limit?: string; usageInDrive?: string; usageInDriveTrash?: string; usage?: string } }`.

### `api.folders.create(…)`

`POST /files` · [docs](<https://developers.google.com/workspace/drive/api/guides/folder>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ignoreDefaultVisibility` | query | `"true"` | yes |
| `fields` | query | `"id,name,mimeType"` | yes |
| `name` | body | `string` | yes |
| `mimeType` | body | `"application/vnd.google-apps.folder"` | yes |

Returns `{ id: string; name?: string; mimeType?: string }`.

### `api.files.create(…)`

`POST /files` on the `upload` base (`https://www.googleapis.com/upload/drive/v3`) · [docs](<https://developers.google.com/workspace/drive/api/guides/manage-uploads>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `uploadType` | query | `"media"` | yes |
| `ignoreDefaultVisibility` | query | `"true"` | yes |
| `fields` | query | `"id,name,mimeType,size,createdTime,modifiedTime,md5Checksum,parents"` | yes |
| `file` | body | `Blob` | yes |

Returns `{ id: string; name?: string; mimeType?: string; size?: string; createdTime?: string; modifiedTime?: string; md5Checksum?: string; parents?: string[] }`.

### `api.files.download(…)`

`GET /files/{fileId}` · [docs](<https://developers.google.com/workspace/drive/api/guides/manage-downloads>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | `string` | yes | The file's id, as a file's `id` answers it. |
| `alt` | query | `"media"` | yes |  |

Returns unread `Response`.
