# ImageKit

Generated from [`src/catalogue/imagekit.ts`](../../src/catalogue/imagekit.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://imagekit.io/docs/api-overview>
- Id: `imagekit`, imported from `0-integrations/catalogue/imagekit`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.imagekit.io/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{privateKey}` and an empty password: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `privateKey` | Private API key | the person, secret |  |  | A restricted key (it starts with private\_) made in the dashboard's Developer options, with media access Read and write: the narrowest that creates folders (it can also upload, delete, move and copy files). Only if the app reads the usage figures, also give it account management Read only, which also lets the key see your origins, URL endpoints and webhooks. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.files.list(…)`

`GET /files` · [docs](<https://imagekit.io/docs/api-reference/digital-asset-management-dam/list-and-search-assets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | query | a string | no | A folder path, such as `/sales-banner/`: only that folder. |
| `searchQuery` | query | a string | no | A Lucene-like query on named fields, such as `createdAt > "7d"`. |
| `fileType` | query | a string, one of `all`, `image`, `non-image` | no |  |
| `sort` | query | a string, one of `ASC_NAME`, `DESC_NAME`, `ASC_CREATED`, `DESC_CREATED`, `ASC_UPDATED`, `DESC_UPDATED`, `ASC_HEIGHT`, `DESC_HEIGHT`, `ASC_WIDTH`, `DESC_WIDTH`, `ASC_SIZE`, `DESC_SIZE`, `ASC_RELEVANCE`, `DESC_RELEVANCE` | no |  |
| `limit` | query | an integer | no | 1 to 1000, 1000 by default. |

Yields each record: an object with `fileId` (a string), `type?` (a string), `name?` (a string), `filePath?` (a string), `mime?` (a string), `size?` (a number), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.files.get(…)`

`GET /files/{fileId}/details` · [docs](<https://imagekit.io/docs/api-reference/digital-asset-management-dam/managing-assets/get-file-details>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | a string | yes | From the file list. |

Returns an object with `fileId` (a string), `type?` (a string), `name?` (a string), `filePath?` (a string), `mime?` (a string), `size?` (a number), `createdAt?` (a string), `updatedAt?` (a string).

### `api.versions.list(…)`

`GET /files/{fileId}/versions` · [docs](<https://imagekit.io/docs/api-reference/digital-asset-management-dam/managing-assets/list-file-versions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | a string | yes | From the file list. |

Returns a list, each an object with `fileId` (a string), `name?` (a string), `filePath?` (a string), `mime?` (a string), `size?` (a number), `createdAt?` (a string), `updatedAt?` (a string), `versionInfo?` (an object with `id?` (a string), `name?` (a string)).

### `api.usage.get(…)`

`GET /accounts/usage` · [docs](<https://imagekit.io/docs/api-reference/account-management-api/get-usage>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `startDate` | query | a string | yes | `YYYY-MM-DD`, before `endDate`, less than 90 days apart. |
| `endDate` | query | a string | yes | `YYYY-MM-DD`, excluded. |

Returns an object with `bandwidthBytes?` (an integer), `mediaLibraryStorageBytes?` (an integer), `videoProcessingUnitsCount?` (an integer), `extensionUnitsCount?` (an integer), `originalCacheStorageBytes?` (an integer).

### `api.folders.create(…)`

`POST /folder` · [docs](<https://imagekit.io/docs/api-reference/digital-asset-management-dam/managing-folders/create-folder>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folderName` | body | a string | yes | Any character but a letter or a digit becomes `_`. |
| `parentFolderPath` | body | a string | yes | `/` for the root, else a path such as `containing/folder/`. |

Returns an empty object.
