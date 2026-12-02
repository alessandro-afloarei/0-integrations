# Google Drive

Generated from [`src/catalogue/googledrive.ts`](../../src/catalogue/googledrive.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `googledrive`, imported from `0-integrations/catalogue/googledrive`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- Base URL: `https://www.googleapis.com/drive/v3`

## Sign-in

### OAuth 2

The person consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`.

Before consenting, the person reads: “It reaches only the Drive files this app creates and the ones you open or pick with it, and on those it could also share, publish, move, rename, overwrite or delete.”

- Scopes asked: `https://www.googleapis.com/auth/drive.file`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

```ts
import { googledrive } from '0-integrations/catalogue/googledrive';

// In integrations({ ... }):
entries: [googledrive],
oauth: { googledrive: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/googledrive; the person starts with a form posted to https://app.example.com/api/integrations/connect/googledrive.
const api = await app.open(googledrive, connectionId, owner);
const answer = await api?.files.get({ fileId: …, fields: … });
```

## Operations

A key ending in `?` may be missing or null.

### `files.get`

`GET /files/{fileId}` · [docs](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | a string | yes | The file's id, as a file's `id` answers it. |
| `fields` | query | `id,name,mimeType,size,createdTime,modifiedTime,md5Checksum,parents` | yes |  |

Returns an object with `id` (a string), `name?` (a string), `mimeType?` (a string), `size?` (a string), `createdTime?` (a string), `modifiedTime?` (a string), `md5Checksum?` (a string), `parents?` (a list, each a string).

### `revisions.list`

`GET /files/{fileId}/revisions` · [docs](https://developers.google.com/workspace/drive/api/reference/rest/v3/revisions/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | a string | yes | The file's id, as a file's `id` answers it. |
| `pageSize` | query | an integer | no | 200 by default, at most 1000. |
| `fields` | query | `nextPageToken,revisions(id,mimeType,modifiedTime,size,md5Checksum,originalFilename)` | yes |  |

Returns an object with `revisions` (a list, each an object with `id` (a string), `mimeType?` (a string), `modifiedTime?` (a string), `size?` (a string), `md5Checksum?` (a string), `originalFilename?` (a string)).

Paged (`cursor`): a walk reads the records at `revisions`.

### `quota.get`

`GET /about` · [docs](https://developers.google.com/workspace/drive/api/reference/rest/v3/about/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | `storageQuota` | yes |  |

Returns an object with `storageQuota?` (an object with `limit?` (a string), `usageInDrive?` (a string), `usageInDriveTrash?` (a string), `usage?` (a string)).

### `folders.create`

`POST /files` · [docs](https://developers.google.com/workspace/drive/api/guides/folder)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ignoreDefaultVisibility` | query | `true` | yes |  |
| `fields` | query | `id,name,mimeType` | yes |  |
| `name` | body | a string | yes |  |
| `mimeType` | body | `application/vnd.google-apps.folder` | yes |  |

Returns an object with `id` (a string), `name?` (a string), `mimeType?` (a string).

### `files.create`

`POST /files` on the `upload` base · [docs](https://developers.google.com/workspace/drive/api/guides/manage-uploads)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uploadType` | query | `media` | yes |  |
| `ignoreDefaultVisibility` | query | `true` | yes |  |
| `fields` | query | `id,name,mimeType,size,createdTime,modifiedTime,md5Checksum,parents` | yes |  |
| `file` | body | the file's bytes | yes |  |

Returns an object with `id` (a string), `name?` (a string), `mimeType?` (a string), `size?` (a string), `createdTime?` (a string), `modifiedTime?` (a string), `md5Checksum?` (a string), `parents?` (a list, each a string).

### `files.download`

`GET /files/{fileId}` · [docs](https://developers.google.com/workspace/drive/api/guides/manage-downloads)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | a string | yes | The file's id, as a file's `id` answers it. |
| `alt` | query | `media` | yes |  |

Returns the file's bytes.
