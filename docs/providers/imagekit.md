# ImageKit

Generated from [`src/catalogue/imagekit.ts`](../../src/catalogue/imagekit.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://imagekit.io/docs/api-overview>
- Import: `import { imagekit } from '0-integrations/catalogue/imagekit'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.imagekit.io/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{privateKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `privateKey` | Private API key | the user, secret | A restricted key (it starts with private\_) made in the dashboard's Developer options, with media access Read and write: the narrowest that creates folders (it can also upload, delete, move and copy files). Only if the app reads the usage figures, also give it account management Read only, which also lets the key see your origins, URL endpoints and webhooks. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.files.list(…)`

`GET /files` · [docs](<https://imagekit.io/docs/api-reference/digital-asset-management-dam/list-and-search-assets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | query | `string` | no | A folder path, such as `/sales-banner/`: only that folder. |
| `searchQuery` | query | `string` | no | A Lucene-like query on named fields, such as `createdAt > "7d"`. |
| `fileType` | query | `string` (`all`, `image`, `non-image`) | no |  |
| `sort` | query | `string` (`ASC_NAME`, `DESC_NAME`, `ASC_CREATED`, `DESC_CREATED`, `ASC_UPDATED`, `DESC_UPDATED`, `ASC_HEIGHT`, `DESC_HEIGHT`, `ASC_WIDTH`, `DESC_WIDTH`, `ASC_SIZE`, `DESC_SIZE`, `ASC_RELEVANCE`, `DESC_RELEVANCE`) | no |  |
| `limit` | query | `integer` | no | 1 to 1000, 1000 by default. |

Yields `{ fileId: string; type?: string; name?: string; filePath?: string; mime?: string; size?: number; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.files.get(…)`

`GET /files/{fileId}/details` · [docs](<https://imagekit.io/docs/api-reference/digital-asset-management-dam/managing-assets/get-file-details>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | `string` | yes | From the file list. |

Returns `{ fileId: string; type?: string; name?: string; filePath?: string; mime?: string; size?: number; createdAt?: string; updatedAt?: string }`.

### `api.versions.list(…)`

`GET /files/{fileId}/versions` · [docs](<https://imagekit.io/docs/api-reference/digital-asset-management-dam/managing-assets/list-file-versions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | `string` | yes | From the file list. |

Returns `{ fileId: string; name?: string; filePath?: string; mime?: string; size?: number; createdAt?: string; updatedAt?: string; versionInfo?: { id?: string; name?: string } }[]`.

### `api.usage.get(…)`

`GET /accounts/usage` · [docs](<https://imagekit.io/docs/api-reference/account-management-api/get-usage>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `startDate` | query | `string` | yes | `YYYY-MM-DD`, before `endDate`, less than 90 days apart. |
| `endDate` | query | `string` | yes | `YYYY-MM-DD`, excluded. |

Returns `{ bandwidthBytes?: integer; mediaLibraryStorageBytes?: integer; videoProcessingUnitsCount?: integer; extensionUnitsCount?: integer; originalCacheStorageBytes?: integer }`.

### `api.folders.create(…)`

`POST /folder` · [docs](<https://imagekit.io/docs/api-reference/digital-asset-management-dam/managing-folders/create-folder>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folderName` | body | `string` | yes | Any character but a letter or a digit becomes `_`. |
| `parentFolderPath` | body | `string` | yes | `/` for the root, else a path such as `containing/folder/`. |

Returns `{}`.
